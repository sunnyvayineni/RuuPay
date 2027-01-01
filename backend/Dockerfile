FROM rust:1-slim-bookworm AS build
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
# The libraries first: they are built again only when Cargo.lock changes
RUN mkdir src && echo 'fn main() {}' > src/main.rs && cargo build --release --locked
COPY src ./src
COPY migrations ./migrations
RUN touch src/main.rs && cargo build --release --locked

FROM debian:bookworm-slim
COPY --from=build /app/target/release/ruupay /usr/local/bin/ruupay
USER nobody
ENV HOST=0.0.0.0 PORT=9080
EXPOSE 9080
CMD ["ruupay"]
