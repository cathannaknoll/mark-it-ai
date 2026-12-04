import type { Plan } from '../config';

/**
 * Billing interface (Phase Four). Intended provider: Stripe Checkout and the
 * Stripe customer portal, so card details never touch this application.
 * Entitlements change only from verified webhook events (signature checked
 * with STRIPE_WEBHOOK_SECRET), never from the browser. Not active: no prices
 * are approved and no live keys are configured.
 */
export interface Entitlement {
  accountId: string;
  plan: Plan;
  status: 'active' | 'trialing' | 'past_due' | 'canceled';
  currentPeriodEnd: string;
}

export interface BillingProvider {
  createCheckoutSession(accountId: string, priceId: string): Promise<{ url: string }>;
  createPortalSession(accountId: string): Promise<{ url: string }>;
  /** Verify the signature and translate a provider event into an entitlement change. */
  handleWebhook(rawBody: string, signature: string): Promise<Entitlement | null>;
  getEntitlement(accountId: string): Promise<Entitlement | null>;
}
