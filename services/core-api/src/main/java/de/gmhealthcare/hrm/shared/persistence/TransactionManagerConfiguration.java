package de.gmhealthcare.hrm.shared.persistence;

import jakarta.persistence.EntityManagerFactory;
import org.apache.commons.logging.LogFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.dao.DataAccessException;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionSystemException;
import org.springframework.transaction.support.DefaultTransactionStatus;

/**
 * The application's JPA transaction manager. When the pool has discarded a lost connection, the rollback fails too, and
 * the stock manager reports only that second failure. Reporting it as a {@link TransactionSystemException} makes Spring
 * keep the first one with it, so the problem boundary still sees why the request failed (SPEC-01 DM-22, AC-390).
 */
@Configuration(proxyBeanMethods = false)
class TransactionManagerConfiguration {
    @Bean
    PlatformTransactionManager transactionManager(EntityManagerFactory factory) {
        return new JpaTransactionManager(factory) {
            {
                // The base class names its logger after this subclass; keep the one `application.yaml` turns off.
                logger = LogFactory.getLog(JpaTransactionManager.class);
            }

            @Override
            protected void doRollback(DefaultTransactionStatus status) {
                try {
                    super.doRollback(status);
                } catch (DataAccessException failure) {
                    throw new TransactionSystemException("The transaction could not be rolled back", failure);
                }
            }
        };
    }
}
