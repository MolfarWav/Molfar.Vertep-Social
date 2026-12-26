// Every screen's strings, merged by i18n/index.ts.
import type { Bundle } from "@/i18n/index";
import { strings as messenger } from "@/screens/messenger/strings";
import { strings as forum } from "@/screens/forum/strings";
import { strings as city } from "@/screens/city/strings";
import { strings as crossings } from "@/screens/crossings/strings";
import { strings as journal } from "@/screens/journal/strings";
import { strings as lore } from "@/screens/lore/strings";
import { strings as profiles } from "@/screens/profiles/strings";
import { strings as settings } from "@/screens/settings/strings";
import { strings as sites } from "@/screens/sites/strings";
import { strings as you } from "@/screens/you/strings";
import { strings as emoji } from "@/emoji/strings";
import { strings as pictures } from "@/pictures/strings";
import { strings as stickers } from "@/stickers/strings";

export const sources: Bundle[] = [messenger, forum, profiles, journal, lore, city, crossings, sites, settings, you, emoji, pictures, stickers];
