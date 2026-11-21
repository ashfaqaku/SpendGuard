-- SpendGuard Database Schema for Supabase
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- COMPANIES TABLE
-- ============================================
CREATE TABLE companies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    logo_url TEXT,
    settings JSONB DEFAULT '{}',
    stripe_customer_id TEXT,
    stripe_subscription_id TEXT,
    subscription_status TEXT DEFAULT 'trial', -- trial, active, past_due, canceled
    subscription_plan TEXT DEFAULT 'starter', -- starter, growth, agency
    trial_ends_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for slug lookups
CREATE INDEX idx_companies_slug ON companies(slug);

-- ============================================
-- USERS TABLE (extends Supabase auth.users)
-- ============================================
CREATE TABLE users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
    email TEXT NOT NULL,
    full_name TEXT,
    avatar_url TEXT,
    role TEXT DEFAULT 'member', -- owner, admin, member
    is_active BOOLEAN DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_company_id ON users(company_id);
CREATE INDEX idx_users_email ON users(email);

-- ============================================
-- SUBSCRIPTIONS TABLE (SaaS tools being tracked)
-- ============================================
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    currency TEXT DEFAULT 'USD',
    billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'yearly')),
    renewal_date DATE NOT NULL,
    category TEXT,
    notes TEXT,
    website_url TEXT,
    logo_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    waste_status TEXT DEFAULT 'active' CHECK (waste_status IN ('active', 'low_usage', 'unused')),
    last_used_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_company_id ON subscriptions(company_id);
CREATE INDEX idx_subscriptions_renewal_date ON subscriptions(renewal_date);
CREATE INDEX idx_subscriptions_is_active ON subscriptions(is_active);
CREATE INDEX idx_subscriptions_waste_status ON subscriptions(waste_status);

-- ============================================
-- TEAM MEMBERS TABLE
-- ============================================
CREATE TABLE team_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role TEXT DEFAULT 'member' CHECK (role IN ('admin', 'member')),
    invited_by UUID REFERENCES users(id) ON DELETE SET NULL,
    invited_at TIMESTAMPTZ DEFAULT NOW(),
    accepted_at TIMESTAMPTZ,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(company_id, email)
);

CREATE INDEX idx_team_members_company_id ON team_members(company_id);
CREATE INDEX idx_team_members_user_id ON team_members(user_id);
CREATE INDEX idx_team_members_status ON team_members(status);

-- ============================================
-- INVITATIONS TABLE
-- ============================================
CREATE TABLE invitations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role TEXT DEFAULT 'member' CHECK (role IN ('admin', 'member')),
    invited_by UUID REFERENCES users(id) ON DELETE SET NULL,
    token TEXT UNIQUE NOT NULL DEFAULT uuid_generate_v4()::text,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_invitations_token ON invitations(token);
CREATE INDEX idx_invitations_company_id ON invitations(company_id);
CREATE INDEX idx_invitations_email ON invitations(email);

-- ============================================
-- INVOICE UPLOADS TABLE (for AI extraction tracking)
-- ============================================
CREATE TABLE invoice_uploads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    file_name TEXT NOT NULL,
    file_url TEXT NOT NULL,
    file_type TEXT NOT NULL, -- pdf, png, jpg, jpeg
    file_size INTEGER,
    extracted_data JSONB,
    extraction_status TEXT DEFAULT 'pending' CHECK (extraction_status IN ('pending', 'processing', 'completed', 'failed')),
    error_message TEXT,
    created_subscription_id UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_invoice_uploads_company_id ON invoice_uploads(company_id);
CREATE INDEX idx_invoice_uploads_status ON invoice_uploads(extraction_status);

-- ============================================
-- RENEWAL ALERTS TABLE
-- ============================================
CREATE TABLE renewal_alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
    alert_type TEXT NOT NULL CHECK (alert_type IN ('7_days', '1_day', 'today', 'overdue')),
    sent_at TIMESTAMPTZ DEFAULT NOW(),
    email_sent BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_renewal_alerts_company_id ON renewal_alerts(company_id);
CREATE INDEX idx_renewal_alerts_subscription_id ON renewal_alerts(subscription_id);

-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================

-- Enable RLS on all tables
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE renewal_alerts ENABLE ROW LEVEL SECURITY;

-- Helper function to get current user's company_id
CREATE OR REPLACE FUNCTION get_user_company_id()
RETURNS UUID AS $$
DECLARE
    company_id UUID;
BEGIN
    SELECT company_id INTO company_id
    FROM users
    WHERE id = auth.uid();
    RETURN company_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- COMPANIES POLICIES
CREATE POLICY "Users can view their own company" ON companies
    FOR SELECT USING (id = get_user_company_id());

CREATE POLICY "Owners can update their company" ON companies
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM users
            WHERE id = auth.uid() AND company_id = companies.id AND role = 'owner'
        )
    );

-- USERS POLICIES
CREATE POLICY "Users can view users in their company" ON users
    FOR SELECT USING (company_id = get_user_company_id());

CREATE POLICY "Users can update their own profile" ON users
    FOR UPDATE USING (id = auth.uid());

CREATE POLICY "Admins can update users in their company" ON users
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM users u
            WHERE u.id = auth.uid() AND u.company_id = users.company_id AND u.role IN ('owner', 'admin')
        )
    );

-- SUBSCRIPTIONS POLICIES
CREATE POLICY "Users can view subscriptions in their company" ON subscriptions
    FOR SELECT USING (company_id = get_user_company_id());

CREATE POLICY "Admins can insert subscriptions" ON subscriptions
    FOR INSERT WITH CHECK (
        company_id = get_user_company_id() AND
        EXISTS (
            SELECT 1 FROM users
            WHERE id = auth.uid() AND company_id = subscriptions.company_id AND role IN ('owner', 'admin')
        )
    );

CREATE POLICY "Admins can update subscriptions" ON subscriptions
    FOR UPDATE USING (
        company_id = get_user_company_id() AND
        EXISTS (
            SELECT 1 FROM users
            WHERE id = auth.uid() AND company_id = subscriptions.company_id AND role IN ('owner', 'admin')
        )
    );

CREATE POLICY "Admins can delete subscriptions" ON subscriptions
    FOR DELETE USING (
        company_id = get_user_company_id() AND
        EXISTS (
            SELECT 1 FROM users
            WHERE id = auth.uid() AND company_id = subscriptions.company_id AND role IN ('owner', 'admin')
        )
    );

-- TEAM MEMBERS POLICIES
CREATE POLICY "Users can view team members in their company" ON team_members
    FOR SELECT USING (company_id = get_user_company_id());

CREATE POLICY "Admins can manage team members" ON team_members
    FOR ALL USING (
        company_id = get_user_company_id() AND
        EXISTS (
            SELECT 1 FROM users
            WHERE id = auth.uid() AND company_id = team_members.company_id AND role IN ('owner', 'admin')
        )
    );

-- INVITATIONS POLICIES
CREATE POLICY "Users can view invitations for their company" ON invitations
    FOR SELECT USING (company_id = get_user_company_id());

CREATE POLICY "Admins can manage invitations" ON invitations
    FOR ALL USING (
        company_id = get_user_company_id() AND
        EXISTS (
            SELECT 1 FROM users
            WHERE id = auth.uid() AND company_id = invitations.company_id AND role IN ('owner', 'admin')
        )
    );

-- Public policy for accepting invitations via token
CREATE POLICY "Anyone can view invitation by token" ON invitations
    FOR SELECT USING (true);

-- INVOICE UPLOADS POLICIES
CREATE POLICY "Users can view uploads in their company" ON invoice_uploads
    FOR SELECT USING (company_id = get_user_company_id());

CREATE POLICY "Admins can insert uploads" ON invoice_uploads
    FOR INSERT WITH CHECK (
        company_id = get_user_company_id() AND
        EXISTS (
            SELECT 1 FROM users
            WHERE id = auth.uid() AND company_id = invoice_uploads.company_id AND role IN ('owner', 'admin')
        )
    );

CREATE POLICY "Admins can update uploads" ON invoice_uploads
    FOR UPDATE USING (
        company_id = get_user_company_id() AND
        EXISTS (
            SELECT 1 FROM users
            WHERE id = auth.uid() AND company_id = invoice_uploads.company_id AND role IN ('owner', 'admin')
        )
    );

-- RENEWAL ALERTS POLICIES
CREATE POLICY "Users can view alerts in their company" ON renewal_alerts
    FOR SELECT USING (company_id = get_user_company_id());

-- ============================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_companies_updated_at BEFORE UPDATE ON companies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_team_members_updated_at BEFORE UPDATE ON team_members
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_invitations_updated_at BEFORE UPDATE ON invitations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_invoice_uploads_updated_at BEFORE UPDATE ON invoice_uploads
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- HELPER VIEWS
-- ============================================

-- Monthly spend per company (for dashboard)
CREATE OR REPLACE VIEW company_monthly_spend AS
SELECT
    s.company_id,
    SUM(
        CASE
            WHEN s.billing_cycle = 'monthly' THEN s.amount
            WHEN s.billing_cycle = 'yearly' THEN s.amount / 12
            ELSE 0
        END
    ) AS total_monthly_spend,
    COUNT(*) FILTER (WHERE s.is_active = true) AS active_tools_count,
    COUNT(*) FILTER (WHERE s.waste_status IN ('low_usage', 'unused') AND s.is_active = true) AS wasted_tools_count,
    SUM(
        CASE
            WHEN s.waste_status IN ('low_usage', 'unused') AND s.billing_cycle = 'monthly' THEN s.amount
            WHEN s.waste_status IN ('low_usage', 'unused') AND s.billing_cycle = 'yearly' THEN s.amount / 12
            ELSE 0
        END
    ) AS estimated_monthly_waste
FROM subscriptions s
GROUP BY s.company_id;

-- Upcoming renewals (next 30 days)
CREATE OR REPLACE VIEW upcoming_renewals AS
SELECT
    s.id,
    s.company_id,
    s.name,
    s.amount,
    s.currency,
    s.billing_cycle,
    s.renewal_date,
    s.category,
    s.logo_url,
    CASE
        WHEN s.renewal_date <= CURRENT_DATE THEN 'overdue'
        WHEN s.renewal_date <= CURRENT_DATE + INTERVAL '1 day' THEN 'today'
        WHEN s.renewal_date <= CURRENT_DATE + INTERVAL '7 days' THEN '7_days'
        ELSE '30_days'
    END AS alert_level
FROM subscriptions s
WHERE s.is_active = true
    AND s.renewal_date <= CURRENT_DATE + INTERVAL '30 days'
ORDER BY s.renewal_date ASC;

-- ============================================
-- STORAGE BUCKET FOR INVOICE UPLOADS
-- ============================================
-- Run this in Supabase Storage dashboard or via SQL:
-- INSERT INTO storage.buckets (id, name, public) VALUES ('invoices', 'invoices', false);
-- Then set up RLS policies on storage.objects for the invoices bucket

-- ============================================
-- RPC: ATOMIC COMPANY CREATION ON SIGNUP
-- ============================================
-- Called from src/app/onboarding/page.tsx:
--   supabase.rpc("signup_create_company", { p_user_id, p_company_name })
--
-- SECURITY DEFINER so it can create the first company + user rows while
-- bypassing RLS. It is guarded so a user can only provision themselves.
--
-- NOTE: there is no trigger on auth.users in this schema, so the public.users
-- row is created/updated here as well.

CREATE OR REPLACE FUNCTION signup_create_company(
    p_user_id UUID,
    p_company_name TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_company_id UUID;
    v_slug TEXT;
    v_email TEXT;
BEGIN
    -- Only the authenticated user may provision their own company
    IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    IF coalesce(trim(p_company_name), '') = '' THEN
        RAISE EXCEPTION 'Company name is required';
    END IF;

    SELECT email INTO v_email FROM auth.users WHERE id = p_user_id;

    -- Unique, URL-safe slug
    v_slug := lower(regexp_replace(p_company_name, '[^a-zA-Z0-9]+', '-', 'g'))
              || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);

    INSERT INTO companies (name, slug)
    VALUES (p_company_name, v_slug)
    RETURNING id INTO v_company_id;

    -- Create or update the application user row
    INSERT INTO users (id, company_id, email, role)
    VALUES (p_user_id, v_company_id, coalesce(v_email, ''), 'owner')
    ON CONFLICT (id) DO UPDATE
        SET company_id = excluded.company_id,
            updated_at = NOW();

    -- team_members.role only allows 'admin' / 'member'
    INSERT INTO team_members (company_id, user_id, email, role, accepted_at, status)
    VALUES (v_company_id, p_user_id, coalesce(v_email, ''), 'admin', NOW(), 'accepted')
    ON CONFLICT (company_id, email) DO NOTHING;

    RETURN v_company_id;
END;
$$;

GRANT EXECUTE ON FUNCTION signup_create_company(UUID, TEXT) TO authenticated;