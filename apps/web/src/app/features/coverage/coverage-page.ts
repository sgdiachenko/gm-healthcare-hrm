import { Component, inject } from '@angular/core';
import { CoverageController } from './coverage-controller';

/** Route component of `/coverage`; its regions follow. */
@Component({ selector: 'app-coverage-page', providers: [CoverageController], template: '' })
export class CoveragePage {
  protected readonly coverage = inject(CoverageController);
}
