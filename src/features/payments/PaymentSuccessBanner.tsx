import { CircleCheck } from "lucide-react";
import styles from "./Payment.module.css";

export function PaymentSuccessBanner({
  payment,
}: {
  payment: { public_name: string; city_name: string; position: string | number | null };
}) {
  return (
    <div className={styles.rrSuccessBanner}>
      <span className={styles.rrSuccessIcon}>
        <CircleCheck aria-hidden="true" size={20} />
      </span>
      <div>
        <strong>
          Payment successful — {payment.public_name}
          {payment.position !== null && " is live"}
        </strong>
        <div>
          {payment.city_name}
          {payment.position !== null && ` · Current position #${payment.position}`}
        </div>
      </div>
    </div>
  );
}
