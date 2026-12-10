package de.gmhealthcare.hrm.scheduling.web;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.scheduling.application.AssignmentConfirmation;
import de.gmhealthcare.hrm.scheduling.application.AssignmentReadService;
import de.gmhealthcare.hrm.scheduling.application.AssignmentReceipt;
import de.gmhealthcare.hrm.scheduling.application.ConfirmCommand;
import de.gmhealthcare.hrm.scheduling.application.ConfirmOutcome;
import de.gmhealthcare.hrm.shared.web.ProblemWriter;
import de.gmhealthcare.hrm.shared.web.RequestFields;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;

/**
 * Maps the typed outcome of a confirmation to a status and a problem body and does nothing else. Request syntax is
 * checked before any lookup, so a 400 is the same for every ID (SPEC-01 "Check order").
 */
@RestController
@RequestMapping("/api/v1")
class AssignmentController {
    private static final Set<String> COMMAND_MEMBERS = Set.of("assignmentId", "employeeId", "expectedShiftVersion");

    private final AssignmentConfirmation confirmation;
    private final AssignmentReadService reads;
    private final ProblemWriter problems;

    AssignmentController(AssignmentConfirmation confirmation, AssignmentReadService reads, ProblemWriter problems) {
        this.confirmation = confirmation;
        this.reads = reads;
        this.problems = problems;
    }

    // `produces` refuses a request that accepts no JSON before the handler runs: otherwise the write commits and only
    // the receipt fails to be written.
    @PostMapping(value = "/shifts/{shiftId}/assignments", produces = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<AssignmentReceipt> confirm(@PathVariable String shiftId, @RequestBody JsonNode body,
                                              @RequestAttribute(CallerSnapshot.ATTRIBUTE) CallerSnapshot caller,
                                              HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        UUID shift = RequestFields.pathId("shiftId", shiftId);
        JsonNode command = RequestFields.object(body, COMMAND_MEMBERS);
        ConfirmCommand parsed = new ConfirmCommand(shift, RequestFields.bodyId(command, "assignmentId"),
                RequestFields.bodyId(command, "employeeId"),
                RequestFields.bodyVersion(command, "expectedShiftVersion"), problems.traceId(request));
        ConfirmOutcome outcome = confirmation.confirm(caller, parsed);
        switch (outcome) {
            case ConfirmOutcome.Created created -> {
                return receipt(HttpStatus.CREATED, created.receipt());
            }
            case ConfirmOutcome.Replayed replayed -> {
                return receipt(HttpStatus.OK, replayed.receipt());
            }
            case ConfirmOutcome.NotFound ignored -> problems.resourceNotFound(request, response);
            case ConfirmOutcome.IdReused ignored -> problems.write(request, response, 409, "ASSIGNMENT_ID_REUSED",
                    "The assignment ID was already used for a different request.");
            case ConfirmOutcome.VersionConflict ignored -> problems.write(request, response, 409,
                    "SHIFT_VERSION_CONFLICT", "The shift has changed since it was reviewed. Refresh and confirm again.");
            case ConfirmOutcome.ShiftFull ignored -> problems.write(request, response, 409, "SHIFT_FULL",
                    "The shift has no open slot.");
            case ConfirmOutcome.Ineligible ineligible -> problems.write(request, response, 409,
                    "CANDIDATE_INELIGIBLE", "The selected employee is not eligible for this shift.",
                    ineligible.reasonCodes().stream().map(Enum::name).toList());
            case ConfirmOutcome.TemporarilyUnavailable unavailable ->
                    problems.failure(request, response, true, unavailable.cause());
            case ConfirmOutcome.InternalFailure failure ->
                    problems.failure(request, response, false, failure.cause());
        }
        return null;
    }

    @GetMapping("/shifts/{shiftId}/assignments/{assignmentId}")
    AssignmentReceipt assignment(@PathVariable String shiftId, @PathVariable String assignmentId,
                                 @RequestAttribute(CallerSnapshot.ATTRIBUTE) CallerSnapshot caller) {
        return reads.receipt(caller, RequestFields.pathId("shiftId", shiftId),
                RequestFields.pathId("assignmentId", assignmentId));
    }

    private static ResponseEntity<AssignmentReceipt> receipt(HttpStatus status, AssignmentReceipt receipt) {
        return ResponseEntity.status(status)
                .header("Location", "/api/v1/shifts/" + receipt.shiftId() + "/assignments/" + receipt.assignmentId())
                .body(receipt);
    }
}
