import { CheckCircle2, XCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

/**
 * Where PayMongo's hosted checkout sends the user afterwards. The app checks
 * the payment itself when the user returns to it, so this page only needs to
 * send them back.
 */
export default function PaymentResultPage({ result }: { result: 'success' | 'cancelled' }) {
  const success = result === 'success';
  const Icon = success ? CheckCircle2 : XCircle;
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <Card className="w-full max-w-md">
        <CardContent className="flex flex-col items-center gap-3 py-6 text-center">
          <Icon className={success ? 'size-12 text-emerald-600' : 'size-12 text-muted-foreground'} />
          <h1 className="text-xl font-semibold">{success ? 'Payment received' : 'Payment cancelled'}</h1>
          <p className="text-sm text-muted-foreground">
            {success
              ? 'You can close this page and go back to the QoLocate app. Your Premium pass turns on as soon as the app confirms the payment.'
              : 'No payment was made. You can close this page, go back to the QoLocate app, and try again anytime.'}
          </p>
          <p className="text-xs text-muted-foreground">
            QoLocate payments run in PayMongo test mode, so no real money is charged.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
