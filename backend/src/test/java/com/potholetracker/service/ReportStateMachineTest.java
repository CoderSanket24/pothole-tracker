package com.potholetracker.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.potholetracker.entity.ReportStatus;
import com.potholetracker.exception.ApiException;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class ReportStateMachineTest {

    private final ReportStateMachine stateMachine = new ReportStateMachine();

    @Test
    void enforcesEveryAllowedAndDisallowedStatusPair() {
        Map<ReportStatus, Set<ReportStatus>> expected = Map.of(
                ReportStatus.OPEN, Set.of(ReportStatus.VERIFIED, ReportStatus.REJECTED),
                ReportStatus.VERIFIED, Set.of(ReportStatus.IN_PROGRESS, ReportStatus.REJECTED),
                ReportStatus.IN_PROGRESS, Set.of(ReportStatus.RESOLVED, ReportStatus.REJECTED),
                ReportStatus.RESOLVED, Set.of(),
                ReportStatus.REJECTED, Set.of()
        );

        for (ReportStatus from : ReportStatus.values()) {
            Set<ReportStatus> allowed = expected.get(from);
            assertThat(stateMachine.allowedTargets(from)).containsExactlyInAnyOrderElementsOf(allowed);

            for (ReportStatus to : ReportStatus.values()) {
                if (allowed.contains(to)) {
                    assertThatCode(() -> stateMachine.validateTransition(from, to))
                            .as("Expected %s -> %s to be allowed", from, to)
                            .doesNotThrowAnyException();
                } else {
                    assertThatThrownBy(() -> stateMachine.validateTransition(from, to))
                            .as("Expected %s -> %s to throw 409", from, to)
                            .isInstanceOf(ApiException.class)
                            .extracting(ex -> ((ApiException) ex).getStatus())
                            .isEqualTo(HttpStatus.CONFLICT);
                }
            }
        }
    }
}
