package com.rundeck.plugins.automationmastery;

import com.dtolabs.rundeck.core.authorization.AuthContext;
import org.hibernate.Session;
import org.hibernate.SessionFactory;
import rundeck.ScheduledExecution;
import rundeck.Workflow;
import rundeck.services.FrameworkService;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

public class AutomationScoreService {
    private final SessionFactory sessionFactory;
    private final FrameworkService frameworkService;

    public AutomationScoreService(final SessionFactory sessionFactory, final FrameworkService frameworkService) {
        this.sessionFactory = sessionFactory;
        this.frameworkService = frameworkService;
    }

    public List<String> accessibleProjects(final AuthContext authContext, final String requestedProject) {
        final Collection<String> projectNames;
        if (requestedProject != null && !requestedProject.isEmpty()) {
            projectNames = Collections.singletonList(requestedProject);
        } else {
            projectNames = frameworkService.projectNames(authContext);
        }
        return new ArrayList<>(projectNames);
    }

    public UserAutomationMetrics calculateMetrics(
        final String username,
        final AuthContext authContext,
        final String requestedProject
    ) {
        final List<String> projects = accessibleProjects(authContext, requestedProject);
        if (projects.isEmpty()) {
            return UserAutomationMetrics.empty();
        }

        final Session session = sessionFactory.getCurrentSession();

        final Object[] executionCounts = (Object[]) session.createQuery(
                "select count(e.id), " +
                    "sum(case when e.status = 'succeeded' then 1 else 0 end) " +
                    "from rundeck.Execution e " +
                    "where e.user = :user " +
                    "and e.project in (:projects) " +
                    "and e.status not in ('scheduled', 'queued')"
            )
            .setParameter("user", username)
            .setParameterList("projects", projects)
            .uniqueResult();

        final long executionTotal = asLong(executionCounts[0]);
        final long successfulExecutions = asLong(executionCounts[1]);
        final double successRate = executionTotal == 0L
            ? 0D
            : round((successfulExecutions * 100D) / executionTotal);

        final long jobsCreated = asLong(
            session.createQuery(
                    "select count(distinct se.id) " +
                        "from rundeck.ScheduledExecution se " +
                        "where se.user = :user " +
                        "and se.project in (:projects)"
                )
                .setParameter("user", username)
                .setParameterList("projects", projects)
                .uniqueResult()
        );

        final List<ScheduledExecution> relevantJobs = session.createQuery(
                "select distinct se " +
                    "from rundeck.ScheduledExecution se " +
                    "left join fetch se.workflow wf " +
                    "left join fetch wf.commands commands " +
                    "where se.project in (:projects) " +
                    "and (" +
                    "se.user = :user or " +
                    "exists (" +
                    "select 1 from rundeck.Execution e " +
                    "where e.scheduledExecution = se and e.user = :user and e.status not in ('scheduled', 'queued')" +
                    ")" +
                    ")",
                ScheduledExecution.class
            )
            .setParameter("user", username)
            .setParameterList("projects", projects)
            .list();

        long complexWorkflows = 0L;
        final Set<Long> jobIds = new LinkedHashSet<>();
        for (final ScheduledExecution scheduledExecution : relevantJobs) {
            if (scheduledExecution == null || scheduledExecution.getId() == null) {
                continue;
            }
            jobIds.add(scheduledExecution.getId());
            final Workflow workflow = scheduledExecution.getWorkflow();
            if (workflow != null && workflow.getCommands() != null && workflow.getCommands().size() > 3) {
                complexWorkflows++;
            }
        }

        final long sharedJobs;
        if (jobIds.isEmpty()) {
            sharedJobs = 0L;
        } else {
            final List<?> grouped = session.createQuery(
                    "select e.scheduledExecution.id " +
                        "from rundeck.Execution e " +
                        "where e.project in (:projects) " +
                        "and e.scheduledExecution.id in (:jobIds) " +
                        "and e.status not in ('scheduled', 'queued') " +
                        "group by e.scheduledExecution.id " +
                        "having count(distinct e.user) > 1"
                )
                .setParameterList("projects", projects)
                .setParameterList("jobIds", jobIds)
                .list();
            sharedJobs = grouped.size();
        }

        return new UserAutomationMetrics(
            executionTotal,
            successRate,
            jobsCreated,
            complexWorkflows,
            sharedJobs
        );
    }

    private static long asLong(final Object value) {
        if (value == null) {
            return 0L;
        }
        if (value instanceof Number) {
            return ((Number) value).longValue();
        }
        return Long.parseLong(value.toString());
    }

    private static double round(final double value) {
        return BigDecimal.valueOf(value).setScale(1, RoundingMode.HALF_UP).doubleValue();
    }

    public static final class UserAutomationMetrics {
        private final long executions;
        private final double successRate;
        private final long jobsCreated;
        private final long complexWorkflows;
        private final long sharedJobs;

        public UserAutomationMetrics(
            final long executions,
            final double successRate,
            final long jobsCreated,
            final long complexWorkflows,
            final long sharedJobs
        ) {
            this.executions = executions;
            this.successRate = successRate;
            this.jobsCreated = jobsCreated;
            this.complexWorkflows = complexWorkflows;
            this.sharedJobs = sharedJobs;
        }

        public static UserAutomationMetrics empty() {
            return new UserAutomationMetrics(0L, 0D, 0L, 0L, 0L);
        }

        public long getExecutions() {
            return executions;
        }

        public double getSuccessRate() {
            return successRate;
        }

        public long getJobsCreated() {
            return jobsCreated;
        }

        public long getComplexWorkflows() {
            return complexWorkflows;
        }

        public long getSharedJobs() {
            return sharedJobs;
        }
    }
}
