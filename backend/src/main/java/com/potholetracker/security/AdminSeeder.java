package com.potholetracker.security;

import com.potholetracker.config.AppProperties;
import com.potholetracker.entity.UserEntity;
import com.potholetracker.entity.UserRole;
import com.potholetracker.repository.UserRepository;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class AdminSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminSeeder.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AppProperties.Security securityProps;

    public AdminSeeder(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            AppProperties properties
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.securityProps = properties.security();
    }

    @Override
    public void run(ApplicationArguments args) {
        String username = securityProps.adminUsername();
        String password = securityProps.adminPassword();

        if (username == null || username.isBlank() || password == null || password.isBlank()) {
            log.warn("ADMIN_USERNAME or ADMIN_PASSWORD not configured; skipping default admin seeding.");
            return;
        }
        String trimmedUser = username.trim();
        if (userRepository.existsByUsername(trimmedUser)) {
            return;
        }

        UserEntity admin = new UserEntity(
                UUID.randomUUID(),
                trimmedUser,
                passwordEncoder.encode(password),
                UserRole.ADMIN,
                OffsetDateTime.now(ZoneOffset.UTC)
        );
        userRepository.save(admin);
        log.info("Seeded default ADMIN user '{}'.", trimmedUser);
    }
}
