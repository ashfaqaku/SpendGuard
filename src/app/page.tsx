import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Check, Shield, TrendingUp, Users, Zap, BarChart3 } from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <Shield className="h-8 w-8 text-primary" />
            <span className="text-xl font-bold">SpendGuard</span>
          </div>
          <div className="hidden md:flex items-center gap-6">
            <Link href="#features" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              Features
            </Link>
            <Link href="#pricing" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              Pricing
            </Link>
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign In
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="sm">Get Started</Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative py-20 md:py-32 lg:py-40 overflow-hidden">
        <div className="container mx-auto px-4">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary mb-6">
              <Zap className="h-4 w-4" />
              <span>New: AI-powered invoice extraction</span>
            </div>
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight mb-6">
              Stop Wasting Money on{" "}
              <span className="text-primary">Unused SaaS Tools</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
              Track, manage, and optimize your SaaS and AI subscriptions. Get visibility into your spend,
              detect waste, and never miss a renewal again.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/signup">
                <Button size="lg" className="w-full sm:w-auto gap-2">
                  <TrendingUp className="h-4 w-4" />
                  Start Free Trial
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  Sign In
                </Button>
              </Link>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              No credit card required · 14-day free trial · Cancel anytime
            </p>
          </div>
        </div>
      </section>

      {/* Trust Indicators */}
      <section className="py-12 border-y">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap items-center justify-center gap-8 text-muted-foreground/60">
            <span className="text-sm font-medium">Trusted by teams at</span>
            <div className="flex items-center gap-6 text-xs font-medium uppercase tracking-wider">
              <span>Acme Digital</span>
              <span>TechStart Inc</span>
              <span>DesignLab Agency</span>
              <span>GrowthCo</span>
              <span>InnovateLabs</span>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 md:py-28">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Everything you need to control SaaS spend</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Built for digital agencies and small companies who use dozens of tools.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: BarChart3,
                title: "Total Spend Visibility",
                description: "See your total monthly and annual spend across all tools at a glance. Track by category, team, or billing cycle.",
              },
              {
                icon: TrendingUp,
                title: "Waste Detection",
                description: "Mark tools as low usage or unused. Instantly see potential monthly savings and make data-driven cancellation decisions.",
              },
              {
                icon: Zap,
                title: "AI Invoice Extraction",
                description: "Upload PDFs or images of invoices. Our AI automatically extracts tool name, amount, billing cycle, and renewal date.",
              },
              {
                icon: Users,
                title: "Team Collaboration",
                description: "Invite team members with admin or member roles. Manage subscriptions together with proper access controls.",
              },
              {
                icon: Shield,
                title: "Renewal Alerts",
                description: "Get email notifications 7 days before renewals. Never get surprised by an unexpected charge again.",
              },
              {
                icon: BarChart3,
                title: "Reports & Insights",
                description: "Track spend trends over time. Export data for finance reviews and budget planning.",
              },
            ].map((feature, index) => (
              <Card key={index} className="h-full transition-shadow hover:shadow-lg">
                <CardHeader>
                  <feature.icon className="h-10 w-10 text-primary mb-3" />
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 md:py-28 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Get started in minutes</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              No complex setup. Connect your account and start tracking immediately.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            {[
              { step: "01", title: "Create Account", description: "Sign up with email or Google. Create your company workspace in seconds." },
              { step: "02", title: "Add Subscriptions", description: "Add tools manually or upload invoices for AI-powered extraction." },
              { step: "03", title: "Optimize & Save", description: "Identify waste, set renewal alerts, and start saving money immediately." },
            ].map((item, index) => (
              <div key={index} className="text-center relative">
                <div className="text-4xl font-bold text-primary/20 mb-4">{item.step}</div>
                <h3 className="text-xl font-semibold mb-2">{item.title}</h3>
                <p className="text-muted-foreground">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 md:py-28">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Simple, transparent pricing</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              All plans include a 14-day free trial. No credit card required.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {[
              {
                name: "Starter",
                price: "$29",
                description: "Perfect for small teams",
                features: ["1 user", "Up to 30 tools", "AI invoice extraction (10/month)", "Renewal alerts", "Basic reports", "Email support"],
                cta: "Start Free Trial",
              },
              {
                name: "Growth",
                price: "$49",
                description: "For growing companies",
                features: ["5 users", "Unlimited tools", "AI invoice extraction (50/month)", "Renewal alerts", "Advanced reports", "Priority support"],
                cta: "Start Free Trial",
                popular: true,
              },
              {
                name: "Agency",
                price: "$79",
                description: "For digital agencies",
                features: ["15 users", "Unlimited tools", "AI invoice extraction (unlimited)", "Renewal alerts", "Custom reports", "Priority support + Slack"],
                cta: "Contact Sales",
              },
            ].map((plan, index) => (
              <Card key={index} className={`relative h-full ${plan.popular ? "border-primary shadow-lg" : ""}`}>
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="bg-primary text-primary-foreground text-xs font-medium px-3 py-1 rounded-full">
                      Most Popular
                    </span>
                  </div>
                )}
                <CardHeader className="text-center">
                  <CardTitle>{plan.name}</CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="mt-4">
                    <span className="text-4xl font-bold">{plan.price}</span>
                    <span className="text-muted-foreground">/month</span>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col flex-1">
                  <ul className="space-y-3 mb-6 flex-1">
                    {plan.features.map((feature, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm">
                        <Check className="h-4 w-4 text-primary shrink-0" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    className="w-full"
                    variant={plan.popular ? "default" : "outline"}
                    asChild
                  >
                    <Link href="/signup">{plan.cta}</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 md:py-28 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to take control of your SaaS spend?</h2>
          <p className="text-lg md:text-xl text-primary-foreground/80 mb-8 max-w-2xl mx-auto">
            Join hundreds of teams saving thousands on unused subscriptions. Start your free trial today.
          </p>
          <Link href="/signup">
            <Button size="lg" variant="secondary" className="gap-2">
              <TrendingUp className="h-4 w-4" />
              Start Free Trial
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2 mb-4">
                <Shield className="h-8 w-8" />
                <span className="text-xl font-bold">SpendGuard</span>
              </div>
              <p className="text-muted-foreground max-w-xs">
                Track, manage, and optimize your SaaS and AI tool subscriptions. Stop wasting money on unused tools.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Product</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="#features" className="hover:text-foreground transition-colors">Features</Link></li>
                <li><Link href="#pricing" className="hover:text-foreground transition-colors">Pricing</Link></li>
                <li><Link href="/login" className="hover:text-foreground transition-colors">Sign In</Link></li>
                <li><Link href="/signup" className="hover:text-foreground transition-colors">Sign Up</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Company</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="#" className="hover:text-foreground transition-colors">About</Link></li>
                <li><Link href="#" className="hover:text-foreground transition-colors">Blog</Link></li>
                <li><Link href="#" className="hover:text-foreground transition-colors">Careers</Link></li>
                <li><Link href="#" className="hover:text-foreground transition-colors">Contact</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">© 2024 SpendGuard. All rights reserved.</p>
            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <Link href="#" className="hover:text-foreground transition-colors">Privacy</Link>
              <Link href="#" className="hover:text-foreground transition-colors">Terms</Link>
              <Link href="#" className="hover:text-foreground transition-colors">Security</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}