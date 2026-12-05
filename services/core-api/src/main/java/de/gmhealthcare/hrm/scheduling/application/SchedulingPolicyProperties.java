package de.gmhealthcare.hrm.scheduling.application;

import de.gmhealthcare.hrm.scheduling.api.SchedulingPolicy;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/** The single configuration of the weekly planned limit and the minimum rest, validated at startup. */
@Validated
@ConfigurationProperties(prefix = "hrm.scheduling")
public record SchedulingPolicyProperties(@NotNull @Positive Integer weeklyPlannedLimitMinutes,
                                         @NotNull @Positive Integer minimumRestMinutes) {
    public SchedulingPolicy policy() {
        return new SchedulingPolicy(weeklyPlannedLimitMinutes, minimumRestMinutes);
    }
}
