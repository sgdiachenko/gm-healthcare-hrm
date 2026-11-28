package com.gm.hrm.optimization.application;

import com.gm.hrm.optimization.persistence.ProposalRepository;
import com.gm.hrm.scheduling.persistence.AssignmentEntity;
import com.gm.hrm.scheduling.persistence.AssignmentJpaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.UUID;

@Service
public class ApplyProposalService {

    private final ProposalRepository proposals;
    private final AssignmentJpaRepository assignments;

    public ApplyProposalService(ProposalRepository proposals, AssignmentJpaRepository assignments) {
        this.proposals = proposals;
        this.assignments = assignments;
    }

    @Transactional
    public void apply(UUID optimizationId) {
        var proposal = proposals.findById(optimizationId).orElseThrow();
        for (var change : proposal.getChanges()) {
            var previous = assignments.findLatestBefore(change.employeeId(), change.startsAt());
            if (previous != null && Duration.between(previous.getEndsAt(), change.startsAt()).toHours() < 11) {
                throw new IllegalStateException("rest violated");
            }
            assignments.save(new AssignmentEntity(change.assignmentId(), change.shiftId(), change.employeeId()));
        }
    }
}
