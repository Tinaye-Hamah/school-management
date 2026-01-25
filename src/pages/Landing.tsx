import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  School,
  Users,
  GraduationCap,
  Shield,
  MessageSquare,
  DollarSign,
  BookOpen,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

const features = [
  {
    icon: Users,
    title: "Student Management",
    description: "Easily manage student records, enrollment, and academic progress from ECD to Form 6.",
  },
  {
    icon: GraduationCap,
    title: "Teacher Portal",
    description: "Empower teachers with tools for attendance registers, scheme books, and class management.",
  },
  {
    icon: DollarSign,
    title: "Financial Management",
    description: "Track fees in USD/ZiG, record payments via EcoCash, and generate financial reports.",
  },
  {
    icon: MessageSquare,
    title: "SMS Communication",
    description: "Send instant announcements to parents and teachers via Econet/NetOne SMS.",
  },
  {
    icon: BookOpen,
    title: "Academic Tools",
    description: "Manage timetables, schemes of work aligned to ZIMSEC curriculum.",
  },
  {
    icon: Shield,
    title: "Secure Access",
    description: "Role-based access control with subscription management for schools.",
  },
];

const plans = [
  { name: "Primary School", students: "Up to 500 learners", price: "US$15" },
  { name: "Secondary School", students: "Up to 1000 learners", price: "US$25" },
  { name: "Combined", students: "Unlimited learners", price: "US$35" },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative overflow-hidden gradient-hero">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_1px_1px,_rgba(255,255,255,0.3)_1px,_transparent_0)] bg-[size:32px_32px]" />
        
        <div className="container relative py-24 lg:py-32">
          <nav className="mb-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl gradient-primary shadow-lg">
                <School className="h-6 w-6 text-primary-foreground" />
              </div>
              <span className="font-display text-2xl font-bold text-primary-foreground">
                EduManage Pro
              </span>
            </div>
            <div className="flex items-center gap-4">
              <Link to="/auth">
                <Button variant="heroOutline" size="lg">
                  Sign In
                </Button>
              </Link>
            </div>
          </nav>

          <div className="mx-auto max-w-4xl text-center">
            <h1 className="font-display text-4xl font-bold tracking-tight text-primary-foreground sm:text-5xl lg:text-6xl animate-fade-in">
              School Management for
              <span className="block text-accent mt-2">Zimbabwean Rural Schools</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-primary-foreground/80 animate-slide-up">
              Empower your school with a comprehensive platform designed for Zimbabwean primary and secondary education. Manage learners, teachers, finances, and communication—all in one place.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4 animate-slide-up">
              <Link to="/auth">
                <Button variant="hero" size="xl">
                  Get Started Free
                  <ArrowRight className="h-5 w-5" />
                </Button>
              </Link>
              <Button variant="heroOutline" size="xl">
                Watch Demo
              </Button>
            </div>
          </div>
        </div>

        {/* Wave Divider */}
        <div className="absolute bottom-0 left-0 right-0">
          <svg viewBox="0 0 1440 120" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path
              d="M0 120L60 105C120 90 240 60 360 45C480 30 600 30 720 37.5C840 45 960 60 1080 67.5C1200 75 1320 75 1380 75L1440 75V120H1380C1320 120 1200 120 1080 120C960 120 840 120 720 120C600 120 480 120 360 120C240 120 120 120 60 120H0Z"
              className="fill-background"
            />
          </svg>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 lg:py-28">
        <div className="container">
          <div className="text-center mb-16">
            <h2 className="font-display text-3xl font-bold sm:text-4xl">
              Everything Your School Needs
            </h2>
            <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
              From student enrollment to financial reporting, we've got you covered with powerful, easy-to-use tools.
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => (
              <div
                key={feature.title}
                className="card-elevated p-6 hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl gradient-primary">
                  <feature.icon className="h-6 w-6 text-primary-foreground" />
                </div>
                <h3 className="font-display text-xl font-semibold mb-2">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-20 lg:py-28 bg-muted/50">
        <div className="container">
          <div className="text-center mb-16">
            <h2 className="font-display text-3xl font-bold sm:text-4xl">
              Simple, Affordable Pricing
            </h2>
            <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
              Choose the plan that fits your school. All plans include full access to our platform.
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-3 max-w-5xl mx-auto">
            {plans.map((plan, index) => (
              <div
                key={plan.name}
                className={`card-elevated p-8 text-center ${
                  index === 1 ? "ring-2 ring-primary scale-105" : ""
                }`}
              >
                <h3 className="font-display text-xl font-semibold">{plan.name}</h3>
                <p className="text-sm text-muted-foreground mt-2">{plan.students}</p>
                <div className="my-6">
                  <span className="text-4xl font-bold font-display">{plan.price}</span>
                  <span className="text-muted-foreground">/month</span>
                </div>
                <ul className="space-y-3 mb-8 text-left">
                  {[
                    "Unlimited teachers",
                    "SMS notifications",
                    "Financial reports",
                    "24/7 support",
                  ].map((feature) => (
                    <li key={feature} className="flex items-center gap-2">
                      <CheckCircle2 className="h-5 w-5 text-success" />
                      <span className="text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  variant={index === 1 ? "default" : "outline"}
                  className="w-full"
                  size="lg"
                >
                  Get Started
                </Button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 lg:py-28">
        <div className="container">
          <div className="card-elevated gradient-primary p-12 lg:p-16 text-center">
            <h2 className="font-display text-3xl font-bold text-primary-foreground sm:text-4xl">
              Ready to Transform Your School?
            </h2>
            <p className="mt-4 text-lg text-primary-foreground/80 max-w-2xl mx-auto">
              Join hundreds of Zimbabwean rural schools already using EduManage Pro to streamline their operations.
            </p>
            <div className="mt-8">
              <Link to="/auth">
                <Button variant="accent" size="xl">
                  Start Your Free Trial
                  <ArrowRight className="h-5 w-5" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-12">
        <div className="container">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <School className="h-6 w-6 text-primary" />
              <span className="font-display font-bold">EduManage Pro</span>
            </div>
            <p className="text-sm text-muted-foreground">
              © 2024 EduManage Pro. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
