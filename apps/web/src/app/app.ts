import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ApiBootstrap } from './shared/api/api-bootstrap';
import { environment } from '../environments/environment';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  private readonly api = inject(ApiBootstrap);
  protected readonly mode = environment.mock ? 'Mock data' : 'Live API';
  protected readonly connection = signal('Checking API…');

  constructor() {
    this.api.csrf().subscribe({
      next: () => this.connection.set('API ready'),
      error: () => this.connection.set('API unavailable'),
    });
  }
}
