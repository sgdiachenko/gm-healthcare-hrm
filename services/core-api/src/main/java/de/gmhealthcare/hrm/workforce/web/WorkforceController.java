package de.gmhealthcare.hrm.workforce.web;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.shared.web.RequestFields;
import de.gmhealthcare.hrm.workforce.application.WorkforceDirectory;
import de.gmhealthcare.hrm.workforce.api.Department;
import de.gmhealthcare.hrm.workforce.api.Employee;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/departments")
class WorkforceController {
    private final WorkforceDirectory directory;

    WorkforceController(WorkforceDirectory directory) {
        this.directory = directory;
    }

    @GetMapping
    List<Department> departments(@RequestAttribute(CallerSnapshot.ATTRIBUTE) CallerSnapshot caller) {
        return directory.departments(caller);
    }

    @GetMapping("/{departmentId}/employees")
    List<Employee> employees(@PathVariable String departmentId,
                             @RequestAttribute(CallerSnapshot.ATTRIBUTE) CallerSnapshot caller) {
        return directory.employees(caller, RequestFields.pathId("departmentId", departmentId));
    }
}
