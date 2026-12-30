import { OAuthGuide } from "@/types/guide";
import { REFERENCE_GUIDES } from "../reference";
import { slackSeedGuide } from "./slack";
import { notionSeedGuide } from "./notion";
import { googleDriveSeedGuide } from "./google-drive";
import { hubspotSeedGuide } from "./hubspot";

export const SEED_GUIDES: OAuthGuide[] = [
  slackSeedGuide,
  notionSeedGuide,
  googleDriveSeedGuide,
  hubspotSeedGuide,
  ...REFERENCE_GUIDES,
];
