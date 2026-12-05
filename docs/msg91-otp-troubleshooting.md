# MSG91 SMS OTP troubleshooting

## Known staging incident

Realrank accepted a Razorpay test payment, but the onboarding screen could not send a code. MSG91 Preview Demo delivered SMS to the same Indian number. Vercel Runtime Logs showed HTTP 403 from `POST /api/v5/widget/sendOtp`. The widget was already set to **Allow Specific**, with **India** allowed.

We set Vercel Functions to Mumbai (`bom1`) in `vercel.json` and deployed the staging branch. With the India allowlist still in place, the next staging test received an SMS, verified the code, and opened **Manage profile** at `/manage`. MSG91 did not independently confirm the country it detected for the failing request.

## Diagnose a recurrence

1. **Separate payment from OTP.** If Realrank shows **Payment successful**, investigate SMS verification using the existing onboarding session while it is valid.
2. **Check the failing request.** In Vercel, open Realrank **Logs**, select **Runtime Logs**, and use **Live** while retrying once. Look for `/onboarding` and the sanitized `MSG91 OTP request rejected` entry. Record the deployment, timestamp with timezone, operation and HTTP status. Use **Request Logs** to check the function's execution region and whether it called MSG91.
3. **For HTTP 403, check region and allowlist together.** Confirm the staging domain points to the latest Preview deployment with `"regions": ["bom1"]`. In MSG91, open the widget's **Country Wise Restriction** and confirm India is allowed. The recipient's `+91` number and the calling server's location are separate. Keep the India allowlist in place while diagnosing. [MSG91's HTTP 403 guide](https://msg91.com/en/help/sendotp/why-do-i-get-an-invalid-request-error-while-requesting-an-otp-widget-)
4. **Check the server integration settings.** Confirm the widget is enabled, SMS is the primary mobile channel, and CAPTCHA and Invisible OTP are off for this server API flow. In Vercel Preview, verify `MSG91_WIDGET_ID` matches the dashboard widget and `MSG91_AUTH_KEY` uses an enabled key from the same MSG91 workspace. A credential edit requires a new deployment. For **400 Widget Not Found**, check the actual JSON body for the exact `widgetId`. [MSG91 OTP Widget API reference](https://docs.msg91.com/otp-widget)
5. **Escalate with a trace if it still fails.** Send MSG91 Support the widget ID, timestamp with timezone, endpoint and HTTP status. Ask what request-origin country MSG91 detected and what rule rejected the request. Share the key name only. The API tester can reveal the Authkey in request details, so keep the staging key in Vercel.
6. **Confirm the full flow.** Use a Razorpay Test Mode checkout and an authorized test number. Verify receipt, submit the code on staging, and confirm the redirect to `/manage`. Keep codes and credential values out of screenshots, logs and support tickets.
