package com.gm.hrm.scheduling.domain;

import com.gm.hrm.scheduling.persistence.AssignmentEntity;
import jakarta.persistence.EntityManager;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.List;

@Component
public class EligibilityPolicy {

    private final EntityManager entityManager;

    public EligibilityPolicy(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    public boolean restSatisfied(long employeeId, HalfOpenInterval target, Duration minimumRest) {
        List<AssignmentEntity> neighbours = entityManager
                .createQuery("select a from AssignmentEntity a where a.employeeId = :id", AssignmentEntity.class)
                .setParameter("id", employeeId)
                .getResultList();
        return neighbours.stream()
                .map(a -> new HalfOpenInterval(a.getStartsAt(), a.getEndsAt()))
                .allMatch(n -> n.gapTo(target).compareTo(minimumRest) >= 0);
    }
}
