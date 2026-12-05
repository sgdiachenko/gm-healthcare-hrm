package de.gmhealthcare.hrm.architecture.fixtures;

/** Negative control: a class off the allow-list that calls a read named {@code *Unscoped}. */
public class ForbiddenUnscopedCaller {
  public void call() {
    readUnscoped();
  }

  private void readUnscoped() {}
}
