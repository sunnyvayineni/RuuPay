package com.ruupay.user.repository;

import com.ruupay.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    List<User> findAllByUsername(String username);
    Optional<User> findByEmail(String email);
    Optional<User> findByUsernameOrEmail(String username, String email);
    boolean existsByUsername(String username);
    boolean existsByEmail(String email);

    Optional<User> findByPayId(String payId);
    boolean existsByPayId(String payId);
    List<User> findByBillerKindIsNotNullOrderById();
    long countByBillerKindIsNull();

    @Query("""
            SELECT u FROM User u WHERE u.billerKind IS NULL AND (
                LOWER(u.username) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(u.email) LIKE LOWER(CONCAT('%', :query, '%'))
                OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :query, '%')) OR u.payId LIKE LOWER(CONCAT('%', :query, '%')))""")
    List<User> searchUsers(@Param("query") String query);
}
