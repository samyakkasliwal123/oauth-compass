import { Directory } from "@/components/Directory";
import { getCuratedGuides } from "@/lib/storage";

export default function HomePage() {
  return <Directory guides={getCuratedGuides()} />;
}
