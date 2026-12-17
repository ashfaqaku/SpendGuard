-- SpendGuard demo seed data
-- Run this in your Supabase SQL Editor AFTER supabase-schema.sql.
-- Idempotent: deletes the demo company (and cascading rows) then re-inserts
-- fresh fake data, so it can be re-run safely.
-- All data is fake — never use real personal data.

-- 1. Remove any existing demo data (cascades to subscriptions, team_members,
--    invitations, invoice_uploads, renewal_alerts via ON DELETE CASCADE).
DELETE FROM companies WHERE slug = 'demo-agency';

-- 2. Demo company
INSERT INTO companies (name, slug, logo_url, settings, stripe_customer_id, stripe_subscription_id, subscription_status, subscription_plan, trial_ends_at)
VALUES (
  'Demo Agency',
  'demo-agency',
  NULL,
  '{}',
  NULL,
  NULL,
  'active',
  'growth',
  NULL
)
RETURNING id;

-- Grab the company id for the inserts below
DO $$
DECLARE
  v_company_id UUID;
BEGIN
  SELECT id INTO v_company_id FROM companies WHERE slug = 'demo-agency';

  -- 3. Demo subscriptions (realistic fake SaaS spend, some waste)
  INSERT INTO subscriptions (company_id, name, amount, currency, billing_cycle, renewal_date, category, waste_status, last_used_at, created_by, website_url, logo_url, notes, is_active)
  VALUES
    (v_company_id, 'Slack', 89.25, 'USD', 'monthly', CURRENT_DATE + INTERVAL '12 days', 'Communication', 'active', CURRENT_DATE - INTERVAL '2 days', NULL, 'https://slack.com', NULL, 'Team chat', TRUE),
    (v_company_id, 'Notion', 24.00, 'USD', 'monthly', CURRENT_DATE + INTERVAL '5 days', 'Productivity', 'low_usage', CURRENT_DATE - INTERVAL '10 days', NULL, 'https://notion.so', NULL, 'Notes and docs', TRUE),
    (v_company_id, 'Figma Professional', 45.00, 'USD', 'monthly', CURRENT_DATE + INTERVAL '20 days', 'Design', 'unused', CURRENT_DATE - INTERVAL '45 days', NULL, 'https://figma.com', NULL, 'Design tool', TRUE),
    (v_company_id, 'AWS', 312.50, 'USD', 'monthly', CURRENT_DATE + INTERVAL '3 days', 'Infrastructure', 'active', CURRENT_DATE - INTERVAL '1 day', NULL, 'https://aws.amazon.com', NULL, 'Cloud infrastructure', TRUE),
    (v_company_id, 'Vercel Pro', 20.00, 'USD', 'monthly', CURRENT_DATE + INTERVAL '8 days', 'Infrastructure', 'active', CURRENT_DATE - INTERVAL '3 days', NULL, 'https://vercel.com', NULL, 'Hosting', TRUE),
    (v_company_id, 'Google Workspace', 72.00, 'USD', 'monthly', CURRENT_DATE + INTERVAL '1 day', 'Productivity', 'active', CURRENT_DATE - INTERVAL '1 day', NULL, 'https://workspace.google.com', NULL, 'Email and docs', TRUE),
    (v_company_id, 'GitHub Team', 42.00, 'USD', 'monthly', CURRENT_DATE + INTERVAL '15 days', 'Development', 'active', CURRENT_DATE - INTERVAL '1 day', NULL, 'https://github.com', NULL, 'Code hosting', TRUE),
    (v_company_id, 'Zoom', 149.90, 'USD', 'yearly', CURRENT_DATE + INTERVAL '60 days', 'Communication', 'low_usage', CURRENT_DATE - INTERVAL '20 days', NULL, 'https://zoom.us', NULL, 'Video calls', TRUE),
    (v_company_id, 'Canva Pro', 119.99, 'USD', 'yearly', CURRENT_DATE + INTERVAL '200 days', 'Design', 'unused', NULL, NULL, 'https://canva.com', NULL, 'Graphics', TRUE),
    (v_company_id, 'HubSpot Starter', 50.00, 'USD', 'monthly', CURRENT_DATE + INTERVAL '18 days', 'Marketing', 'active', CURRENT_DATE - INTERVAL '5 days', NULL, 'https://hubspot.com', NULL, 'CRM', TRUE);

  RAISE NOTICE 'Demo company id: %', v_company_id;
  RAISE NOTICE 'Demo data seeded for demo-agency. Sign up demo@spendguard.test on /signup, then link the user to this company.';
END $$;
