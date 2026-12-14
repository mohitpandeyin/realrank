import { Button } from "@/components/ui/Button";
import { otpChannelName, type OtpChannel } from "./otp-channels";
import styles from "./OtpDeliveryActions.module.css";

export function OtpDeliveryActions({
  channels,
  active,
  pending,
}: {
  channels: OtpChannel[];
  active?: OtpChannel;
  pending: boolean;
}) {
  if (active) {
    const alternative = channels.find((channel) => channel !== active);
    return (
      <div className={styles.recovery}>
        {channels.includes(active) && (
          <button type="submit" name="channel" value={active} disabled={pending}>
            {pending ? "Sending…" : "Resend code"}
          </button>
        )}
        {alternative && (
          <div>
            <span>Didn’t receive it?</span>{" "}
            <button type="submit" name="channel" value={alternative} disabled={pending}>
              Send by {otpChannelName(alternative)}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={styles.choices}>
      {channels.map((channel, index) => (
        <Button
          key={channel}
          name="channel"
          value={channel}
          type="submit"
          variant={index === 0 ? "primary" : "outline"}
          disabled={pending}
        >
          {pending ? "Sending…" : `Send code ${channel === "whatsapp" ? "on WhatsApp" : "by SMS"}`}
        </Button>
      ))}
    </div>
  );
}
