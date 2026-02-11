import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Users,
  GraduationCap,
  Shield,
  MessageSquare,
  DollarSign,
  BookOpen,
  ArrowRight,
  School,
} from "lucide-react";

const features = [
  {
    icon: Users,
    title: "Student Management",
    description:
      "Easily manage student records, enrollment, and academic progress from ECD to Form 6.",
  },
  {
    icon: GraduationCap,
    title: "Teacher Portal",
    description:
      "Empower teachers with tools for attendance registers, scheme books, and class management.",
  },
  {
    icon: DollarSign,
    title: "Financial Management",
    description:
      "Track fees in USD/ZiG, record payments via EcoCash, and generate financial reports.",
  },
  {
    icon: MessageSquare,
    title: "SMS Communication",
    description:
      "Send instant announcements to parents and teachers via Econet/NetOne SMS.",
  },
  {
    icon: BookOpen,
    title: "Academic Tools",
    description:
      "Manage timetables, schemes of work aligned to ZIMSEC curriculum.",
  },
  {
    icon: Shield,
    title: "Secure Access",
    description:
      "Role-based access control with subscription management for schools.",
  },
];


export default function Landing() {
  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-gray-100">
        <div className="container flex items-center justify-between py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: '#1A7A7A' }}>
              <School className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold" style={{ color: '#1A7A7A', fontFamily: 'Poppins, sans-serif' }}>
              Ronga
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/auth">
              <Button
                variant="outline"
                className="border-[#1A7A7A] text-[#1A7A7A] hover:bg-[#1A7A7A] hover:text-white transition-colors"
              >
                Sign In
              </Button>
            </Link>
            <Link to="/auth">
              <Button
                className="text-white transition-colors"
                style={{ background: '#1A7A7A' }}
              >
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-24 lg:py-36">
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #1A7A7A 1px, transparent 0)', backgroundSize: '40px 40px' }} />
        <div className="container relative">
          <div className="mx-auto max-w-3xl text-center">
            <div
              className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium mb-8"
              style={{ background: 'rgba(26, 122, 122, 0.08)', color: '#1A7A7A' }}
            >
              <School className="h-4 w-4" />
              Smart School Management Made Simple
            </div>
            <h1
              className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl leading-tight"
              style={{ fontFamily: 'Poppins, sans-serif', color: '#1a1a1a' }}
            >
              Manage Your School
              <span className="block" style={{ color: '#1A7A7A' }}>
                With Confidence
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-gray-500 leading-relaxed">
              A comprehensive platform designed for Zimbabwean primary and secondary
              schools. Manage learners, teachers, finances, and
              communication—all in one place.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link to="/auth">
                <Button
                  size="lg"
                  className="text-white px-8 py-6 text-base rounded-xl shadow-lg hover:shadow-xl transition-all"
                  style={{ background: '#1A7A7A' }}
                >
                  Start Free Trial
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
              <Button
                variant="outline"
                size="lg"
                className="px-8 py-6 text-base rounded-xl border-gray-200 text-gray-600 hover:bg-gray-50"
              >
                Watch Demo
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 lg:py-28 bg-gray-50/60">
        <div className="container">
          <div className="text-center mb-16">
            <h2
              className="text-3xl font-bold sm:text-4xl"
              style={{ fontFamily: 'Poppins, sans-serif', color: '#1a1a1a' }}
            >
              Everything Your School Needs
            </h2>
            <p className="mt-4 text-lg text-gray-500 max-w-2xl mx-auto">
              From student enrollment to financial reporting, powerful tools that are easy to use.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="group bg-white rounded-2xl p-7 border border-gray-100 hover:border-[#1A7A7A]/20 hover:shadow-lg transition-all duration-300"
              >
                <div
                  className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl"
                  style={{ background: 'rgba(26, 122, 122, 0.08)' }}
                >
                  <feature.icon className="h-6 w-6" style={{ color: '#1A7A7A' }} />
                </div>
                <h3
                  className="text-lg font-semibold mb-2"
                  style={{ fontFamily: 'Poppins, sans-serif', color: '#1a1a1a' }}
                >
                  {feature.title}
                </h3>
                <p className="text-gray-500 text-sm leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>


      {/* CTA Section */}
      <section className="py-20 lg:py-28">
        <div className="container">
          <div
            className="rounded-3xl p-12 lg:p-16 text-center"
            style={{ background: '#1A7A7A' }}
          >
            <h2
              className="text-3xl font-bold text-white sm:text-4xl"
              style={{ fontFamily: 'Poppins, sans-serif' }}
            >
              Ready to Transform Your School?
            </h2>
            <p className="mt-4 text-lg text-white/75 max-w-2xl mx-auto">
              Join hundreds of Zimbabwean schools already using Ronga to
              streamline their operations.
            </p>
            <div className="mt-8">
              <Link to="/auth">
                <Button
                  size="lg"
                  className="px-8 py-6 text-base rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all"
                  style={{ background: '#C4A24C', color: '#fff' }}
                >
                  Start Your Free Trial
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-10">
        <div className="container">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: '#1A7A7A' }}>
                <School className="h-4 w-4 text-white" />
              </div>
              <span className="font-bold" style={{ color: '#1A7A7A', fontFamily: 'Poppins, sans-serif' }}>
                Ronga
              </span>
            </div>
            <p className="text-sm text-gray-400">
              © 2026 Ronga. Smart School Management Made Simple.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
