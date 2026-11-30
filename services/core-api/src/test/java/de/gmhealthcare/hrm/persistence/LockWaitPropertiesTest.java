package de.gmhealthcare.hrm.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.shared.persistence.LockWaitProperties;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;

class LockWaitPropertiesTest {
  private final ApplicationContextRunner context = new ApplicationContextRunner()
      .withUserConfiguration(PropertiesConfig.class);

  @Test
  void bindsApprovedTwoSecondWait() {
    context.withPropertyValues("hrm.lock.timeout=2s")
        .run(value -> assertThat(value.getBean(LockWaitProperties.class).timeout().toMillis()).isEqualTo(2000));
  }

  @Test
  void missingOrNonpositiveWaitRefusesStartup() {
    context.run(value -> assertThat(value.getStartupFailure()).isNotNull());
    context.withPropertyValues("hrm.lock.timeout=0s")
        .run(value -> assertThat(value.getStartupFailure()).isNotNull());
    context.withPropertyValues("hrm.lock.timeout=-1s")
        .run(value -> assertThat(value.getStartupFailure()).isNotNull());
  }

  @Configuration(proxyBeanMethods = false)
  @EnableConfigurationProperties(LockWaitProperties.class)
  static class PropertiesConfig {}
}
