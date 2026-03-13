package com.rundeck.plugins.automationmastery;

import java.util.List;

public class DashboardWidgetController {
    private final AutomationLevelCalculator automationLevelCalculator;
    private final LinkedInShareService linkedInShareService;

    public DashboardWidgetController(
        final AutomationLevelCalculator automationLevelCalculator,
        final LinkedInShareService linkedInShareService
    ) {
        this.automationLevelCalculator = automationLevelCalculator;
        this.linkedInShareService = linkedInShareService;
    }

    public WidgetData buildWidgetData(
        final AutomationScoreService.UserAutomationMetrics metrics,
        final List<String> evaluatedProjects,
        final String scopeLabel
    ) {
        final double score =
            (metrics.getExecutions() * 0.4D)
                + (metrics.getSuccessRate() * 0.2D)
                + (metrics.getJobsCreated() * 0.2D)
                + (metrics.getComplexWorkflows() * 0.1D)
                + (metrics.getSharedJobs() * 0.1D);

        final String tier = automationLevelCalculator.determineTier(metrics.getExecutions());
        final WidgetData widgetData = new WidgetData(
            score,
            automationLevelCalculator.determineLevel(score),
            tier,
            metrics.getExecutions(),
            metrics.getSuccessRate(),
            metrics.getJobsCreated(),
            metrics.getComplexWorkflows(),
            metrics.getSharedJobs(),
            evaluatedProjects.size(),
            scopeLabel
        );
        final LinkedInShareService.SharePayload sharePayload = linkedInShareService.buildSharePayload(widgetData);
        widgetData.setShareMessage(sharePayload.getMessage());
        widgetData.setShareUrl(sharePayload.getShareUrl());
        return widgetData;
    }

    public static final class WidgetData {
        private final double score;
        private final String level;
        private final String tier;
        private final long executions;
        private final double successRate;
        private final long jobsCreated;
        private final long complexWorkflows;
        private final long sharedJobs;
        private final int projectCount;
        private final String scope;
        private String shareMessage;
        private String shareUrl;

        public WidgetData(
            final double score,
            final String level,
            final String tier,
            final long executions,
            final double successRate,
            final long jobsCreated,
            final long complexWorkflows,
            final long sharedJobs,
            final int projectCount,
            final String scope
        ) {
            this.score = score;
            this.level = level;
            this.tier = tier;
            this.executions = executions;
            this.successRate = successRate;
            this.jobsCreated = jobsCreated;
            this.complexWorkflows = complexWorkflows;
            this.sharedJobs = sharedJobs;
            this.projectCount = projectCount;
            this.scope = scope;
        }

        public double getScore() {
            return score;
        }

        public String getLevel() {
            return level;
        }

        public String getTier() {
            return tier;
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

        public int getProjectCount() {
            return projectCount;
        }

        public String getScope() {
            return scope;
        }

        public String getShareMessage() {
            return shareMessage;
        }

        public void setShareMessage(final String shareMessage) {
            this.shareMessage = shareMessage;
        }

        public String getShareUrl() {
            return shareUrl;
        }

        public void setShareUrl(final String shareUrl) {
            this.shareUrl = shareUrl;
        }
    }
}
