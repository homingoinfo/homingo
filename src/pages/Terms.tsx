import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';

const Terms = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-4xl py-8 px-4">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="mb-6">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>

        <h1 className="text-3xl font-bold mb-8">Terms of Service</h1>
        
        <div className="prose prose-sm max-w-none space-y-6">
          <p className="text-muted-foreground">Last updated: January 2025</p>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">1. Acceptance of Terms</h2>
            <p className="text-muted-foreground leading-relaxed">
              By accessing and using Homingo, you accept and agree to be bound by the terms and provision of this agreement. 
              If you do not agree to abide by the above, please do not use this service.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">2. Use of Service</h2>
            <p className="text-muted-foreground leading-relaxed">
              Homingo provides a platform for property listings and rental searches. Users may browse listings, 
              post properties, and connect with other users. You agree to use the service only for lawful purposes 
              and in accordance with these Terms.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">3. User Accounts</h2>
            <p className="text-muted-foreground leading-relaxed">
              When you create an account with us, you must provide accurate, complete, and current information. 
              You are responsible for safeguarding the password and for all activities that occur under your account.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">4. Property Listings</h2>
            <p className="text-muted-foreground leading-relaxed">
              Users who post property listings must ensure that all information provided is accurate and truthful. 
              Misleading or fraudulent listings are strictly prohibited and may result in account termination.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">5. User Conduct</h2>
            <p className="text-muted-foreground leading-relaxed">
              You agree not to use the service to: post false or misleading information, harass other users, 
              violate any applicable laws, or engage in any activity that disrupts the service.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">6. Limitation of Liability</h2>
            <p className="text-muted-foreground leading-relaxed">
              Homingo shall not be liable for any indirect, incidental, special, consequential, or punitive damages 
              resulting from your use of or inability to use the service.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">7. Changes to Terms</h2>
            <p className="text-muted-foreground leading-relaxed">
              We reserve the right to modify or replace these Terms at any time. It is your responsibility to 
              check these Terms periodically for changes.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">8. Contact Us</h2>
            <p className="text-muted-foreground leading-relaxed">
              If you have any questions about these Terms, please contact us at support@homingo.app
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Terms;
