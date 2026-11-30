import { inject, Injectable } from '@angular/core';
import { GMHealthcareHRMAPIService } from '../../../../../../contracts/generated/client/hrm-api';
import type { Session } from '../../../../../../contracts/generated/client/model';
import { GetSession200Response } from '../../../../../../contracts/generated/zod/hrm-api.zod';

@Injectable({ providedIn: 'root' })
export class ApiBootstrap {
  private readonly client = inject(GMHealthcareHRMAPIService);

  csrf() {
    return this.client.getCsrfToken();
  }

  parseSession(value: unknown): Session {
    return GetSession200Response.parse(value);
  }
}
