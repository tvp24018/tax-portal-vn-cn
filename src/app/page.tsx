import TaxLookupWorkspace from '@/components/TaxLookupWorkspace';
import HomeRegisterBar from '@/components/HomeRegisterBar';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <HomeRegisterBar />
      <TaxLookupWorkspace />
    </div>
  );
}