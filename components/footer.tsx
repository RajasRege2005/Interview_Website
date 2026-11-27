import Link from "next/link";
import { Github, Twitter, Linkedin, Code2, BrainCircuit } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border/60 bg-card/40 mt-auto">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex items-center justify-center h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 text-primary">
                <Code2 className="w-4 h-4" />
              </div>
              <span className="text-base font-bold text-foreground">
                Rehearse<span className="text-primary font-mono">AI</span>
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed max-w-sm">
              All-in-one interview preparation platform with live coding technical tests, AI speech and attention tracking, and comprehensive performance reports.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <h4 className="font-semibold text-foreground uppercase tracking-wider text-[11px]">Features</h4>
            <ul className="space-y-2 text-muted-foreground">
              <li>
                <Link href="/interview/coding" className="hover:text-primary transition-colors">
                  Timed Live Coding
                </Link>
              </li>
              <li>
                <Link href="/interview" className="hover:text-primary transition-colors">
                  Behavioral Mock Interviews
                </Link>
              </li>
              <li>
                <Link href="/coding" className="hover:text-primary transition-colors">
                  Problem Challenges
                </Link>
              </li>
              <li>
                <Link href="/reports" className="hover:text-primary transition-colors">
                  Performance Reports
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-xs">
            <h4 className="font-semibold text-foreground uppercase tracking-wider text-[11px]">Navigation</h4>
            <ul className="space-y-2 text-muted-foreground">
              <li>
                <Link href="/dashboard" className="hover:text-primary transition-colors">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/profile" className="hover:text-primary transition-colors">
                  Profile Settings
                </Link>
              </li>
              <li>
                <Link href="/interview" className="hover:text-primary transition-colors">
                  Start Practice
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-border/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>&copy; {new Date().getFullYear()} RehearseAI. Built for technical and behavioral interview success.</span>
          <div className="flex items-center gap-4">
            <Link href="/interview" className="hover:text-foreground transition-colors">
              Interviews
            </Link>
            <Link href="/coding" className="hover:text-foreground transition-colors">
              Challenges
            </Link>
            <Link href="/reports" className="hover:text-foreground transition-colors">
              Reports
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
