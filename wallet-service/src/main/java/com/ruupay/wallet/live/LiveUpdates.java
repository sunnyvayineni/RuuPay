package com.ruupay.wallet.live;

import jakarta.annotation.PreDestroy;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * Tells the open pages of a user that their balance changed (server-sent events).
 *
 * <p>An update is only a hint to load the new data. A page that misses one, for example while it is
 * offline, loads everything again when it reconnects.
 */
@Component
public class LiveUpdates {

    private static final int MAX_PAGES_PER_USER = 5;

    /** After this time the page connects again, and its login is checked again. */
    private static final Duration LIFETIME = Duration.ofMinutes(30);

    private final Map<Long, Deque<SseEmitter>> pages = new ConcurrentHashMap<>();

    /** A thread of its own, so a slow browser never holds up a payment. A full queue drops updates. */
    private final ThreadPoolExecutor sender = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(1000), new ThreadPoolExecutor.DiscardPolicy());

    public SseEmitter connect(Long userId) {
        SseEmitter page = new SseEmitter(LIFETIME.toMillis());
        page.onCompletion(() -> remove(userId, page));
        page.onTimeout(page::complete);
        pages.compute(userId, (id, open) -> {
            Deque<SseEmitter> all = open == null ? new ArrayDeque<>() : new ArrayDeque<>(open);
            if (all.size() >= MAX_PAGES_PER_USER) {
                all.removeFirst().complete();
            }
            all.addLast(page);
            return all;
        });
        sender.execute(() -> send(userId, page, SseEmitter.event().comment("connected")));
        return page;
    }

    /** Runs after the commit, so a page never hears about money that did not move. */
    @TransactionalEventListener
    public void walletChanged(WalletChange change) {
        sender.execute(() -> pagesOf(change.userId()).forEach(page ->
                send(change.userId(), page, SseEmitter.event().name("wallet").data(change, MediaType.APPLICATION_JSON))));
    }

    public void send(Notice notice) {
        sender.execute(() -> pagesOf(notice.userId()).forEach(page ->
                send(notice.userId(), page, SseEmitter.event().name("request").data(notice, MediaType.APPLICATION_JSON))));
    }

    /** Keeps connections open and finds the ones that are gone. */
    @Scheduled(fixedRate = 15_000)
    void keepAlive() {
        sender.execute(() -> pages.keySet().forEach(userId -> pagesOf(userId).forEach(page ->
                send(userId, page, SseEmitter.event().comment("still here")))));
    }

    private List<SseEmitter> pagesOf(Long userId) {
        Deque<SseEmitter> open = pages.get(userId);
        return open == null ? List.of() : List.copyOf(open);
    }

    private void send(Long userId, SseEmitter page, SseEmitter.SseEventBuilder event) {
        try {
            page.send(event);
        } catch (IOException | IllegalStateException e) { // the page was closed
            remove(userId, page);
        }
    }

    private void remove(Long userId, SseEmitter page) {
        pages.computeIfPresent(userId, (id, open) -> {
            Deque<SseEmitter> rest = new ArrayDeque<>(open);
            rest.remove(page);
            return rest.isEmpty() ? null : rest;
        });
    }

    @PreDestroy
    void stop() {
        sender.shutdownNow();
        pages.values().forEach(open -> open.forEach(SseEmitter::complete));
    }

    @Configuration
    @EnableScheduling
    static class Scheduling {
    }
}
