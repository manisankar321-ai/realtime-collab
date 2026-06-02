import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ArrowRight, FileText, Users, Zap, Shield, Sparkles } from "lucide-react";
import { Layout } from "@/components/layout";
import { motion } from "framer-motion";

export function LandingPage() {
  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const item = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } }
  };

  return (
    <Layout>
      <div className="flex-1 bg-background relative overflow-hidden">
        {/* Abstract background elements */}
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-primary/5 blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-accent/5 blur-[120px] pointer-events-none" />

        <div className="container px-4 md:px-6 relative z-10">
          <motion.div 
            variants={container}
            initial="hidden"
            animate="show"
            className="flex flex-col items-center justify-center space-y-12 py-24 md:py-32 lg:py-48 text-center"
          >
            <motion.div variants={item} className="space-y-6 max-w-3xl">
              <div className="inline-flex items-center rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-sm font-medium text-primary mb-4">
                <Sparkles className="mr-2 h-4 w-4" />
                The editor you've been waiting for
              </div>
              <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
                Write together, <br/> <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">without the noise.</span>
              </h1>
              <p className="mx-auto max-w-[700px] text-lg text-muted-foreground sm:text-xl leading-relaxed">
                CollabDocs is a precise, trustworthy writing environment for remote teams. 
                Fast, information-dense, and beautifully crafted. Every pixel earns its place.
              </p>
            </motion.div>
            
            <motion.div variants={item} className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
              <Link href="/sign-up">
                <Button size="lg" className="w-full sm:w-auto h-12 px-8 text-base shadow-lg shadow-primary/20 hover-elevate">
                  Start Writing <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Link href="/sign-in">
                <Button size="lg" variant="outline" className="w-full sm:w-auto h-12 px-8 text-base border-primary/20 hover:bg-primary/5">
                  Sign In
                </Button>
              </Link>
            </motion.div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.7 }}
            className="mx-auto grid max-w-5xl items-center gap-6 py-12 lg:grid-cols-3 lg:gap-12"
          >
            <div className="flex flex-col justify-center space-y-4 bg-card p-8 rounded-2xl border border-border shadow-sm hover-elevate transition-all">
              <div className="bg-primary/10 w-12 h-12 rounded-lg flex items-center justify-center text-primary mb-2">
                <Zap className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">Fast & Smooth</h3>
              <p className="text-muted-foreground">Real-time sync that feels instantaneous. Never lose a keystroke.</p>
            </div>
            <div className="flex flex-col justify-center space-y-4 bg-card p-8 rounded-2xl border border-border shadow-sm hover-elevate transition-all">
              <div className="bg-primary/10 w-12 h-12 rounded-lg flex items-center justify-center text-primary mb-2">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">Built for Teams</h3>
              <p className="text-muted-foreground">Live presence, threaded comments, and robust role management.</p>
            </div>
            <div className="flex flex-col justify-center space-y-4 bg-card p-8 rounded-2xl border border-border shadow-sm hover-elevate transition-all">
              <div className="bg-primary/10 w-12 h-12 rounded-lg flex items-center justify-center text-primary mb-2">
                <Shield className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">Trustworthy</h3>
              <p className="text-muted-foreground">Version history and checkpoints ensure your work is always safe.</p>
            </div>
          </motion.div>
        </div>
      </div>
    </Layout>
  );
}
