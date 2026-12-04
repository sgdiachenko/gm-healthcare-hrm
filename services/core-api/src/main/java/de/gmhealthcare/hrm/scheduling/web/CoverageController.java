package de.gmhealthcare.hrm.scheduling.web;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.scheduling.application.CoverageReadService;
import de.gmhealthcare.hrm.scheduling.application.CoverageViews;
import de.gmhealthcare.hrm.shared.web.RequestFields;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Request syntax is checked before any lookup, so a 400 is the same for every ID. */
@RestController
@RequestMapping("/api/v1")
class CoverageController {
    private final CoverageReadService reads;

    CoverageController(CoverageReadService reads) {
        this.reads = reads;
    }

    @GetMapping("/departments/{departmentId}/shifts")
    List<CoverageViews.ShiftSummary> shifts(@PathVariable String departmentId,
                                            @RequestParam(required = false) String weekStart,
                                            @RequestAttribute(CallerSnapshot.ATTRIBUTE) CallerSnapshot caller) {
        UUID department = RequestFields.pathId("departmentId", departmentId);
        return reads.shifts(caller, department, RequestFields.weekStart(weekStart));
    }

    @GetMapping("/departments/{departmentId}/workload")
    CoverageViews.WorkloadResponse workload(@PathVariable String departmentId,
                                            @RequestParam(required = false) String weekStart,
                                            @RequestAttribute(CallerSnapshot.ATTRIBUTE) CallerSnapshot caller) {
        UUID department = RequestFields.pathId("departmentId", departmentId);
        return reads.workload(caller, department, RequestFields.weekStart(weekStart));
    }

    @GetMapping("/shifts/{shiftId}/candidates")
    CoverageViews.CandidateResponse candidates(@PathVariable String shiftId,
                                               @RequestAttribute(CallerSnapshot.ATTRIBUTE) CallerSnapshot caller) {
        return reads.candidates(caller, RequestFields.pathId("shiftId", shiftId));
    }
}
