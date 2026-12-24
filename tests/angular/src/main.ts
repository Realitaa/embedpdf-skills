import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { Reader } from './generated/headless/reader';
import { ReportViewer } from './generated/persistence/report-viewer';
import { Report } from './generated/skill/report';

const reports = [
  { id: 'r1', url: '/report.pdf' },
  { id: 'r2', url: '/welcome.pdf' },
];

@Component({
  selector: 'app-root',
  imports: [Reader, Report, ReportViewer],
  template: `
    @switch (host) {
      @case ('angular-headless') { <app-reader /> }
      @case ('angular-persistence') { <app-report-viewer [report]="report()" /> }
      @case ('angular-skill') { <app-report src="/report.pdf" /> }
    }
  `,
})
class App {
  protected readonly host = location.search.slice(1);
  protected readonly report = signal(reports[0]);
  constructor() {
    Object.assign(window, { show: (index: number) => this.report.set(reports[index]) });
  }
}

bootstrapApplication(App).catch(console.error);
