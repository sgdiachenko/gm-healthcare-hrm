package com.gm.hrm.scheduling.web;

import com.gm.hrm.scheduling.persistence.ShiftEntity;
import com.gm.hrm.scheduling.persistence.ShiftRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
public class ShiftAssignmentController {

    private final ShiftRepository shiftRepository;

    public ShiftAssignmentController(ShiftRepository shiftRepository) {
        this.shiftRepository = shiftRepository;
    }

    @GetMapping("/api/shifts/{shiftId}")
    public ShiftEntity getShift(@PathVariable UUID shiftId) {
        return shiftRepository.findById(shiftId).orElseThrow();
    }
}
