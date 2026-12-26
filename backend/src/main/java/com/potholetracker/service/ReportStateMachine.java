package com.potholetracker.service;

import com.potholetracker.entity.ReportStatus;
import com.potholetracker.exception.ApiException;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
public class ReportStateMachine {

    private static final Map<ReportStatus, Set<ReportStatus>> ALLOWED_TRANSITIONS;

    static {
        EnumMap<ReportStatus, Set<ReportStatus>> map = new EnumMap<>(ReportStatus.class);
        map.put(ReportStatus.OPEN, EnumSet.of(ReportStatus.VERIFIED, ReportStatus.REJECTED));
        map.put(ReportStatus.VERIFIED, EnumSet.of(ReportStatus.IN_PROGRESS, ReportStatus.REJECTED));
        map.put(ReportStatus.IN_PROGRESS, EnumSet.of(ReportStatus.RESOLVED, ReportStatus.REJECTED));
        map.put(ReportStatus.RESOLVED, EnumSet.noneOf(ReportStatus.class));
        map.put(ReportStatus.REJECTED, EnumSet.noneOf(ReportStatus.class));
        ALLOWED_TRANSITIONS = Map.copyOf(map);
    }

    public void validateTransition(ReportStatus current, ReportStatus target) {
        Set<ReportStatus> allowed = ALLOWED_TRANSITIONS.getOrDefault(current, Set.of());
        if (!allowed.contains(target)) {
            String message = allowed.isEmpty()
                    ? "Report in terminal status %s cannot transition to %s.".formatted(current, target)
                    : "Cannot transition report from %s to %s. Allowed targets: %s.".formatted(current, target, allowed);
            throw new ApiException(HttpStatus.CONFLICT, "Invalid Status Transition", message);
        }
    }

    public Set<ReportStatus> allowedTargets(ReportStatus current) {
        return ALLOWED_TRANSITIONS.getOrDefault(current, Set.of());
    }
}
