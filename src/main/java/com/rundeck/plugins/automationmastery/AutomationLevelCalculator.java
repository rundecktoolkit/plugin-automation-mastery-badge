package com.rundeck.plugins.automationmastery;

import java.util.LinkedHashMap;
import java.util.Map;

public class AutomationLevelCalculator {
    public String determineLevel(final double score) {
        if (score < 100D) {
            return "L1 Beginner";
        }
        if (score <= 300D) {
            return "L2 Operator";
        }
        if (score <= 800D) {
            return "L3 Automation Builder";
        }
        if (score <= 2000D) {
            return "L4 Automation Architect";
        }
        return "L5 Automation Champion";
    }

    public String determineTier(final long executionVolume) {
        if (executionVolume < 100L) {
            return "Bronze";
        }
        if (executionVolume < 1000L) {
            return "Silver";
        }
        if (executionVolume < 5000L) {
            return "Gold";
        }
        if (executionVolume < 10000L) {
            return "Platinum";
        }
        return "Diamond";
    }

    public Map<String, Long> tierThresholds() {
        final Map<String, Long> thresholds = new LinkedHashMap<>();
        thresholds.put("Bronze", 0L);
        thresholds.put("Silver", 100L);
        thresholds.put("Gold", 1000L);
        thresholds.put("Platinum", 5000L);
        thresholds.put("Diamond", 10000L);
        return thresholds;
    }
}
