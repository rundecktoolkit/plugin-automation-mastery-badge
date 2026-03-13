package com.rundeck.plugins.automationmastery;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.DecimalFormat;
import java.text.NumberFormat;
import java.util.Locale;

public class LinkedInShareService {
    private static final String RUNDECK_URL = "https://www.rundeck.com/";

    public SharePayload buildSharePayload(final DashboardWidgetController.WidgetData widgetData) {
        final String tier = widgetData.getTier().toUpperCase(Locale.ROOT);
        final NumberFormat integerFormat = NumberFormat.getIntegerInstance(Locale.US);
        final DecimalFormat rateFormat = new DecimalFormat("0.#");

        final String message =
            "I reached " + tier + " Automation Level on Rundeck Runbook Automation.\n"
                + integerFormat.format(widgetData.getExecutions()) + "+ automated operations executed with "
                + rateFormat.format(widgetData.getSuccessRate()) + "% success rate.";

        final String shareUrl =
            "https://www.linkedin.com/feed/?shareActive=true&text="
                + URLEncoder.encode(message + "\n" + RUNDECK_URL, StandardCharsets.UTF_8);

        return new SharePayload(message, shareUrl);
    }

    public static final class SharePayload {
        private final String message;
        private final String shareUrl;

        public SharePayload(final String message, final String shareUrl) {
            this.message = message;
            this.shareUrl = shareUrl;
        }

        public String getMessage() {
            return message;
        }

        public String getShareUrl() {
            return shareUrl;
        }
    }
}
