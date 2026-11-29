// One terminal: a stack of driver sessions. The Linux shell is the bottom; `vtysh` pushes the FRR driver (PLT-03c).
import type { DriverContext, DriverExec, DriverSession } from './drivers/driver.ts';

export class TerminalSession {
  private stack: DriverSession[];
  private readonly ctx: DriverContext;
  private readonly openShell: (ctx: DriverContext) => DriverSession;

  get nodeId(): string {
    return this.ctx.nodeId;
  }

  constructor(ctx: DriverContext, openShell: (ctx: DriverContext) => DriverSession) {
    this.ctx = ctx;
    this.openShell = openShell;
    this.stack = [openShell(ctx)];
  }

  get top(): DriverSession {
    return this.stack[this.stack.length - 1]!;
  }

  prompt(): string {
    return this.top.prompt();
  }

  exec(line: string): DriverExec & { driver: 'linux' | 'frr'; driverAfter: 'linux' | 'frr' } {
    const driver = this.top.platform;
    const r = this.top.exec(line);
    if (r.handoff) this.stack.push(r.handoff);
    else if (r.exit && this.stack.length > 1) this.stack.pop();
    return { ...r, driver, driverAfter: this.top.platform };
  }

  /** Back to the Linux shell with its default mode (reset, LAB-04). */
  reset(): void {
    this.stack = [this.openShell(this.ctx)];
  }
}
