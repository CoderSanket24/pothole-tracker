package com.potholetracker.service;

import com.potholetracker.dto.AuthUserResponse;
import com.potholetracker.dto.LoginRequest;
import com.potholetracker.dto.LoginResponse;
import com.potholetracker.entity.UserEntity;
import com.potholetracker.exception.ApiException;
import com.potholetracker.repository.UserRepository;
import com.potholetracker.security.JwtService;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final String dummyHash;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        // Precomputed dummy hash mitigates username-existence timing differences.
        this.dummyHash = passwordEncoder.encode("timing-mitigation-dummy");
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        String username = request.username().trim();
        UserEntity user = userRepository.findByUsername(username).orElse(null);

        if (user == null) {
            passwordEncoder.matches(request.password(), dummyHash);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid Credentials", "Incorrect username or password.");
        }
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid Credentials", "Incorrect username or password.");
        }

        JwtService.IssuedToken issued = jwtService.issueToken(user);
        return new LoginResponse(
                issued.token(),
                "Bearer",
                issued.expiresAt(),
                new AuthUserResponse(user.getId(), user.getUsername(), user.getRole())
        );
    }

    @Transactional(readOnly = true)
    public AuthUserResponse currentUser(Jwt jwt) {
        UUID userId = UUID.fromString(jwt.getSubject());
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid Token", "User account no longer exists."));
        return new AuthUserResponse(user.getId(), user.getUsername(), user.getRole());
    }
}
