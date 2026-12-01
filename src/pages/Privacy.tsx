import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';

const Privacy = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-4xl py-8 px-4">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="mb-6">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>

        <h1 className="text-3xl font-bold mb-8">Privacy Policy</h1>
        
        <div className="prose prose-sm max-w-none space-y-6">
          <p className="text-muted-foreground">Last updated: January 2025</p>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">1. Information We Collect</h2>
            <p className="text-muted-foreground leading-relaxed">
              We collect information you provide directly to us, such as when you create an account, 
              post a property listing, or contact us for support. This may include your name, email address, 
              phone number, and property details.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">2. How We Use Your Information</h2>
            <p className="text-muted-foreground leading-relaxed">
              We use the information we collect to provide, maintain, and improve our services, 
              process transactions, send you technical notices and support messages, and respond to your 
              comments and questions.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">3. Information Sharing</h2>
            <p className="text-muted-foreground leading-relaxed">
              We do not share your personal information with third parties except as described in this policy. 
              We may share information with service providers who perform services on our behalf, 
              or when required by law.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">4. Data Security</h2>
            <p className="text-muted-foreground leading-relaxed">
              We take reasonable measures to help protect your personal information from loss, theft, 
              misuse, unauthorized access, disclosure, alteration, and destruction.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">5. Your Choices</h2>
            <p className="text-muted-foreground leading-relaxed">
              You may update, correct, or delete your account information at any time by logging into your account. 
              You may also opt out of receiving promotional communications from us.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">6. Cookies</h2>
            <p className="text-muted-foreground leading-relaxed">
              We use cookies and similar tracking technologies to track activity on our service and 
              hold certain information. You can instruct your browser to refuse all cookies or to 
              indicate when a cookie is being sent.
            </p>
            <p className="text-muted-foreground leading-relaxed">
              We use Google Tag Manager to manage website tags. Depending on the tags configured,
              Google Analytics may collect usage information such as pages viewed, browser and device
              details, and interactions with the site. Google processes data collected by its services
              under its own privacy policy.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">7. Children's Privacy</h2>
            <p className="text-muted-foreground leading-relaxed">
              Our service is not intended for use by children under the age of 18. We do not knowingly 
              collect personal information from children under 18.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">8. Changes to This Policy</h2>
            <p className="text-muted-foreground leading-relaxed">
              We may update this privacy policy from time to time. We will notify you of any changes 
              by posting the new policy on this page.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">9. Contact Us</h2>
            <p className="text-muted-foreground leading-relaxed">
              If you have any questions about this Privacy Policy, please contact us at privacy@homingo.app
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Privacy;
