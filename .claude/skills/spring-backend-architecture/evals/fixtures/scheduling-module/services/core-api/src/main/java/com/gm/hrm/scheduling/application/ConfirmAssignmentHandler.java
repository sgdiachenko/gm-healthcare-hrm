package com.gm.hrm.scheduling.application;

import com.gm.hrm.scheduling.api.ConfirmAssignmentCommand;
import com.gm.hrm.scheduling.api.AssignmentReceipt;
import com.gm.hrm.access.api.DepartmentScope;
import com.gm.hrm.scheduling.domain.AssignmentRules;
import com.gm.hrm.scheduling.persistence.LockingQueries;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ConfirmAssignmentHandler {

    private final LockingQueries locks;
    private final AssignmentRules rules;
    private final DepartmentScope scope;

    public ConfirmAssignmentHandler(LockingQueries locks, AssignmentRules rules, DepartmentScope scope) {
        this.locks = locks;
        this.rules = rules;
        this.scope = scope;
    }

    @Transactional
    public AssignmentReceipt handle(ConfirmAssignmentCommand command) {
        var shift = locks.lockShift(command.shiftId());
        scope.requireManagerOf(command.actorId(), shift.departmentId());
        var employee = locks.lockEmployee(command.employeeId());
        var context = locks.reloadPlanningContext(shift.id(), employee.id());
        rules.requireAllHardRules(context, command);
        return locks.insertAssignmentWithAudit(command, context); // assignment, version and audit in one transaction
    }
}
