#!/usr/bin/env node
/**
 * প্রশ্নল্যাব (ProshnoLab) — Non-destructive Question Reclassifier
 *
 * Safely reclassifies subject/topic for ALL 5,010 BCS questions IN PLACE
 * (preserving 100% of curated Gemini explanations & option analyses!),
 * applies OCR Bengali vowel-order normalization (`াে`/`ো` -> `ো`),
 * applies permanent verified overrides from scripts/subject_topic_overrides.json,
 * and rebuilds chapters.json + manifest.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'public', 'data', 'bcs');
const MANIFEST_PATH = path.join(DATA_DIR, 'manifest.json');
const CHAPTERS_PATH = path.join(DATA_DIR, 'chapters.json');
const OVERRIDES_PATH = path.join(__dirname, 'subject_topic_overrides.json');

function normClassify(s) {
  return String(s || '')
    .normalize('NFC')
    .replace(/\u09BE\u09C7/g, '\u09CB') // া + ে -> ো (fixes প্রােটিন, লােহিত, রাঙানাে!)
    .replace(/\u09C7\u09BE/g, '\u09CB') // ে + া -> ো
    .replace(/\u09C7\u09D7/g, '\u09CC') // ে + ৗ -> ৌ
    .replace(/\u09BE\u09D7/g, '\u09CC') // া + ৗ -> ৌ
    .replace(/\u09AF\u09BC/g, '\u09DF') // য + ় -> য়
    .replace(/\u09A1\u09BC/g, '\u09DC') // ড + ় -> ড়
    .replace(/\u09A2\u09BC/g, '\u09DD') // ঢ + ় -> ঢ়
    .replace(/\u200c|\u200d/g, '')
    .trim();
}

function normalizeTerm(s) {
  return normClassify(s)
    .replace(/\u09BC/g, '')
    .replace(/য়/g, 'য').replace(/ড়/g, 'ড').replace(/ঢ়/g, 'ঢ')
    .replace(/মুহাম্মদ/g, 'মুহম্মদ')
    .replace(/আহম্মদ/g, 'আহমদ')
    .toLowerCase()
    .replace(/['’‘"“”`—–\-:;,.?!()\[\]{}_।…\/\\]/g, '')
    .replace(/\s+/g, '')
    .trim();
}

// High-precision classifier (zero substring collisions, full OCR fix, curated explanation fallback!)
function classify(qObj, overrides) {
  if (overrides[qObj.id]) return overrides[qObj.id];

  // Keep handcrafted 10th BCS canonical mapping untouched unless overridden
  if (qObj.examId === 'bcs-10') {
    return { subject: qObj.subject, topic: qObj.topic };
  }

  const q = normClassify(qObj.question);
  const ans = qObj.correctIndex >= 0 && qObj.options[qObj.correctIndex]
    ? normClassify(qObj.options[qObj.correctIndex].text)
    : '';
  const expl = qObj.analysisDepth === 'curated' ? normClassify(qObj.explanation || '') : '';
  const lowQ = q.toLowerCase();
  const enLetters = (q.match(/[a-zA-Z]/g) || []).length;
  const bnLetters = (q.match(/[\u0980-\u09FF]/g) || []).length;

  // 1. GEOGRAPHY & ENVIRONMENT
  if (/কার্টাগেনা|মন্ট্রিল প্রটোকল|মন্ট্রিল প্রোটোকল|কিয়োটো|প্যারিস জলবায়ু|প্যারিস চুক্তি|রামসার কনভেনশন|রামসার সাইট|কপ-২১|COP[\s\-]?\d+|বর্জ্যের আন্তঃসীমান্ত|জলবায়ু পরিবর্তন|বৈশ্বিক উষ্ণায়ন|গ্রিনহাউস|গ্রিন হাউজ|গ্রিনহাউজ|ওজোন স্তর|ওজোনস্তর|Ozone Depleting|ট্রপোমণ্ডল|স্ট্রাটোমণ্ডল|বায়ুমণ্ডল|বায়ুমন্ডল|ভূমিকম্প|সুনামি|সুনামী|ঘূর্ণিঝড়|টর্নেডো|জলোচ্ছ্বাস|দুর্যোগ|আপদ\s*\(Hazard\)|বৃহৎ স্কেল মানচিত্র|মধ্যম উচ্চতার মেঘ|এভারেস্ট শৃঙ্গ|ভঙ্গিল পর্বত|আগ্নেয় পর্বত|স্তূপ পর্বত|অক্ষাংশ|দ্রাঘিমা|কর্কটক্রান্তি|মকরক্রান্তি|নিরক্ষরেখা|নিরক্ষীয় তল|মূল মধ্যরেখা|আন্তর্জাতিক তারিখ রেখা|বায়ুপ্রবাহ|মৌসুমী বায়ু|নিয়ত বায়ু|অয়ন বায়ু|আগ্নেয়গিরি|মালভূমি|সমুদ্রস্রোত|জোয়ার-ভাটা|জোয়ারের কত সময়|বাস্তুসংস্থান|জীববৈচিত্র্য|পরিবেশগত|ভূমিরূপ|হিমবাহ|সমবৃষ্টিপাত|সমোষ্ণরেখা|সমচাপ|মরুভূমি|পর্বতমালা|হ্রদের দেশ|উপদ্বীপ|গভীরতম হ্রদ|গভীরতম স্থান|বৃহত্তম মহাদেশ|বায়ুচাপ|পাললিক শিলা|আগ্নেয় শিলা|রূপান্তরিত শিলা|কোন ধরনের শিলা|ম্যানগ্রোভ বনাঞ্চলে|বিশ্ব পরিবেশ দিবস/.test(q)) {
    return { subject: 'geography', topic: 'ভূগোল, জলবায়ু ও দুর্যোগ' };
  }

  // 2. BANGLA GRAMMAR & LIT GUARD (prevents math/science hijacking ব্যাসবাক্য, মুনাফা শব্দ, রক্তে রাঙানো, সরকারকে!)
  if (/ব্যাসবাক্য/.test(q)) return { subject: 'bangla', topic: 'সমাস' };
  if (/আমার ভাইয়ের রক্তে রাঙানো|রক্তে রাঙানো একুশে/.test(q)) {
    return { subject: 'bangladesh', topic: 'ভাষা আন্দোলন ও স্বাধিকার সংগ্রাম' };
  }
  if (/কোনটি.*ধাতু|কি ধাতু|কী ধাতু|অধাতু|তাপ পরিবাহক.*ধাতু|পানি অপেক্ষা হালকা/.test(q)) {
    return { subject: 'science', topic: 'রসায়ন ও পদার্থের গঠন' };
  }

  // 3. COMPUTER & ICT (never hijack reading passages!)
  const isReadingPassage = /^read the following passage/i.test(q);
  const ictBnQ = /কম্পিউটার|সফটওয়্যার|হার্ডওয়্যার|ইন্টারনেট|নেটওয়ার্ক|বাইনারি|বাইনারী|অক্টাল|হেক্সাডেসিমাল|মাইক্রোপ্রসেসর|মাইক্রো প্রসেসর|অপারেটিং সিস্টেম|অপারেটিং সিস্টিম|ডাটাবেজ|ডাটাবেস|ডেটাবেজ|প্রোগ্রামিং|অ্যালগরিদম|কম্পাইলার|ই-মেইল|ইমেইল|ওয়েবসাইট|ওয়েব ঠিকানা|ব্রাউজার|ফায়ারওয়াল|এনক্রিপশন|ম্যালওয়্যার|ফিশিং|ট্রোজান|অ্যান্টিভাইরাস|ক্লাউড কম্পিউটিং|ক্লাউড সার্ভার|ক্লাউড প্লাটফর্ম|কীবোর্ড|কি-বোর্ড|মাদারবোর্ড|পেনড্রাইভ|হার্ডডিস্ক|ফ্লপি ডিস্ক|ক্যাশ মেমরি|বুলিয়ান|লজিক গেট|লজিক গেইট|লজিক সার্কিট|কম্বিনেশনাল লজিক|ইউনিকোড|অ্যাসকি|অপটিক্যাল ফাইবার|ব্লুটুথ|ওয়াই-ফাই|কৃত্রিম বুদ্ধিমত্তা|মেশিন লার্নিং|ব্লকচেইন|লিনাক্স|স্প্রেডশিট|কিলোবাইট|মেগাবাইট|গিগাবাইট|টেরাবাইট|সুপার কম্পিউটার|মেইনফ্রেম|টপোলজি|সাইবার|ই-কমার্স|ওয়েব পেজ|সার্চ ইঞ্জিন|মডেম|রাউটার|প্রিন্টার|স্ক্যানার|কম্পিউটার ভাইরাস|র‍্যানসমওয়্যার|হ্যাকিং|কপি করা ডাটা|ডিজিটাল সিগন্যাল|অ্যানালগ সিগন্যাল|এম্বেডেড সিস্টেম|কমিউনিকেশন সিস্টেমে গেটওয়ে|মোবাইল কমিউনিকেশনে 4G|মাইক্রোসফট|কত বিটের|ডিজিটাল ঘড়ি|ক্যালকুলেটরে|ইনপুট ডিভাইস|আউটপুট ডিভাইস|মেমোরিটিতে|যোগাযোগের দূরত্ব সবচেয়ে কম|মোবাইল ফোনে কোন Mode|সোস্যাল মিডিয়া|সোশ্যাল মিডিয়া|এনড্রয়েড|অ্যান্ড্রয়েড|1’s complement|1's complement/;
  const ictEnQ = /\b(CPU|RAM|ROM|DRAM|SRAM|BIOS|HTTP|HTTPS|HTML|XML|SQL|TCP|UDP|FTP|SMTP|DNS|URL|IPv4|IPv6|IP-V6|IP-V4|LAN|WAN|MAN|PAN|OSI|USB|SSD|HDD|IoT|RFID|GPS|MICR|OCR|API|SCSI|ITU|GHz|Pixel|Stack|Queue|Blockchain|Spyware|Linkedin|LinkedIn|Pay as You Go|Storage Device|output device|input device|Full-duplex|Push এবং Pop|4G Standard|ASCII|Unicode|binary|octal|hexadecimal|Boolean Algebra|microprocessor|operating system|database|compiler|algorithm|malware|phishing|firewall|encryption|router|modem|browser|spreadsheet|cloud computing|Linux|Windows|Android|kilobyte|megabyte|gigabyte|terabyte|bit|byte|email|webpage|HTML5|CSS|Computer System|Computer|GPRS|Cellular Data|Quantum Computing|Social Networking|Job Scheduling|Starvation|Oracle Corporation|Face Recognition|3G Language|Back ?up)\b/i;
  if (!isReadingPassage && (ictBnQ.test(q) || ictEnQ.test(q))) {
    if (/বাইনারি|বাইনারী|অক্টাল|হেক্সাডেসিমাল|বুলিয়ান|লজিক গেট|লজিক গেইট|লজিক সার্কিট|1’s complement|1's complement|\b(ASCII|Unicode|binary|octal|hexadecimal|Boolean Algebra)\b|ইউনিকোড|অ্যাসকি|কিলোবাইট|address লাইন/.test(q)) {
      return { subject: 'computer', topic: 'সংখ্যা পদ্ধতি ও লজিক গেট' };
    }
    if (/ইন্টারনেট|নেটওয়ার্ক|ওয়েব ঠিকানা|গেটওয়ে|মোবাইল কমিউনিকেশনে 4G|4G Standard|ডিজিটাল সিগন্যাল|মোবাইল ফোনে কোন Mode|যোগাযোগের দূরত্ব|\b(HTTP|HTTPS|TCP|UDP|IPv4|IPv6|IP-V6|DNS|URL|LAN|WAN|MAN|FTP|SMTP|OSI|Wi-Fi|Bluetooth|malware|phishing|firewall|email|RFID|GPS|Spyware|Linkedin|ITU)\b|রাউটার|মডেম|ফায়ারওয়াল|ম্যালওয়্যার|ফিশিং|কম্পিউটার ভাইরাস|ব্লুটুথ|ওয়াই-ফাই|অপটিক্যাল ফাইবার|টপোলজি|সাইবার|ব্রাউজার|সার্চ ইঞ্জিন|ই-মেইল|ইমেইল|সোস্যাল মিডিয়া|সোশ্যাল মিডিয়া/.test(q)) {
      return { subject: 'computer', topic: 'নেটওয়ার্কিং ও সাইবার নিরাপত্তা' };
    }
    if (/ডাটাবেজ|ডাটাবেস|ডেটাবেজ|ক্লাউড|মাইক্রোসফট|কপি করা ডাটা|এনড্রয়েড|অ্যান্ড্রয়েড|Push এবং Pop|এক প্রান্তে সংযোজিত|\b(SQL|database|compiler|algorithm|Linux|Windows|Android|Excel|spreadsheet|MS Word|cloud computing|operating system|3G Language|Back ?up|Face Recognition|API|Blockchain|Pay as You Go|OCR)\b|সফটওয়্যার|অপারেটিং সিস্টেম|প্রোগ্রামিং|কম্পাইলার|অ্যালগরিদম|লিনাক্স|স্প্রেডশিট|কৃত্রিম বুদ্ধিমত্তা|মেশিন লার্নিং|ব্লকচেইন/.test(q)) {
      return { subject: 'computer', topic: 'সফটওয়্যার, ডাটাবেজ ও প্রযুক্তি' };
    }
    return { subject: 'computer', topic: 'কম্পিউটার হার্ডওয়্যার ও মৌলিক তথ্য' };
  }

  // 4. SCIENCE (Biology / Medicine / Chemistry / Physics — strict guards against ম্যাগাজিন, শিক্ষার্থীর, বর্ণশিক্ষার, প্রতিরোধ, মোটর সাইকেল!)
  if (/(?<!ম্যাগা)জিন(?!\w)|বিজ্ঞানী|রোগজীবাণু|টিকা আবিষ্কার|পেনিসিলিন|পেনিসিলিয়াম|ভিটামিন|রক্তকণিকা|লোহিত কণিকা|শ্বেত কণিকা|অণুচক্রিকা|হিমোগ্লোবিন|হৃৎপিণ্ড|হৃদযন্ত্রের|হার্ট থেকে রক্ত|কিডনি|বৃক্ক|যকৃৎ|যকৃত|লিভার|ইনসুলিন|হরমোন|এনজাইম|ডিএনএ|DNA|RNA|ক্রোমোজোম|ক্রোমোজম|মস্তিষ্ক কোন তন্ত্রের|সালোকসংশ্লেষণ|পরাগায়ন|অভিযোজন|ম্যালেরিয়া|ডেঙ্গু|যক্ষ্মা|ডায়াবেটিস|ডায়াবেটিক|নিউমোনিয়া|হেপাটাইটিস|হেপাইটিস|কলেরা|টাইফয়েড|জন্ডিস|পোলিও|কোভিড-১৯|ক্যান্সার|ভাইরাসজনিত|ব্যাকটেরিয়াজনিত|ব্যাকটেরিয়ার|পুষ্টি|সুষম খাদ্য|প্রোটিন|আমিষ|শর্করা|অ্যান্টিবায়োটিক|জলজ উদ্ভিদ|উদ্ভিদে|উদ্ভিদের|উদ্ভিদ বায়ু থেকে|মাছ অক্সিজেন|শ্বসন|পানির জীব|প্রাণী জগতের|প্রাণিজগতের|বংশসম্মন্ধীয়|জীবাণুমুক্ত|এনজিওপ্লাস্টি|স্পাইনাল কর্ড|শৈশব-অন্ধত্ব|নিউক্লিয়াস ও সাইটোপ্লাজম|এপিকালচার|ক্লোনিং|বহুমূত্র|রোগের সম্পর্ক|রোগ হয়|রোগ হয়|রোগ সম্পর্কে|রোগে আক্রান্ত|রোগ কোনটি|রোগের প্রাদুর্ভাব|ক্লোন|ইস্টের|অণুজীব|কোষের|রক্তের|রক্তে|হাড় ও দাঁত|হাড় থাকে|স্তন্যপায়ী প্রাণী|ফলের পরিপক্বতা|ফল পাকানোর|ভাইরাস সম্পর্কে|ভাইরাসের জন্য/.test(q) && !/কম্পিউটার|ডিজিটাল|সফটওয়্যার|মুক্ত ঘোষণা করে|ফার্মাসিউটিক্যাল/.test(q)) {
    return { subject: 'science', topic: 'জীববিজ্ঞান, মানবদেহ ও পুষ্টি' };
  }

  // 5. ENGLISH (never hijack Bengali GK book-author questions!)
  const isBengaliBookAuthorQ = /বইটির লেখক|গ্রন্থের রচয়িতা|গ্রন্থটির লেখক|গ্রন্থের লেখক|রচয়িতা কে/.test(q);
  if (enLetters > bnLetters * 1.15 && !/[০-৯]/.test(q) && !isBengaliBookAuthorQ) {
    if (isReadingPassage) return { subject: 'english', topic: 'Grammar & Usage' };
    if (/shakespeare|macbeth|hamlet|othello|king lear|tempest|merchant of venice|julius caesar|romeo|twelfth night|as you like it|midsummer|sonnet/i.test(q)) {
      return { subject: 'english', topic: 'English Literature' };
    }
    if (/author|wrote|written by|poet|novel|drama|play|poem|character|literary|literature|restoration period|milton|wordsworth|shelley|keats|byron|coleridge|dickens|hardy|orwell|hemingway|eliot|yeats|shaw|blake|swift|pope|dryden|chaucer|spenser|marlowe|bacon|donne|austen|bronte|tennyson|browning|arnold|conrad|joyce|woolf|lawrence|faulkner|frost|emerson|whitman|twain|ode|elegy|epic|ballad|tragedy|comedy|renaissance|romantic|victorian|elizabethan|metaphysical|augustan|who said|famous line|stanza|blank verse|soliloquy/i.test(lowQ)) {
      return { subject: 'english', topic: 'English Literature' };
    }
    if (/synonym|antonym|opposite|similar meaning|closest in meaning/i.test(lowQ)) return { subject: 'english', topic: 'Synonyms & Antonyms' };
    if (/idiom|phrase|meaning of|proverb|expression/i.test(lowQ)) return { subject: 'english', topic: 'Idioms & Phrases' };
    if (/spelling|correctly spelt|spelled|misspelt/i.test(lowQ)) return { subject: 'english', topic: 'Spelling' };
    if (/preposition/i.test(lowQ)) return { subject: 'english', topic: 'Prepositions' };
    if (/voice|passive|active|narration|indirect speech|direct speech|reported speech/i.test(lowQ)) return { subject: 'english', topic: 'Voice & Narration' };
    if (/correct sentence|grammatically correct|error|which one is correct|choose the correct/i.test(lowQ)) return { subject: 'english', topic: 'Sentence Correction' };
    if (/noun|pronoun|adjective|adverb|verb|gerund|participle|infinitive|clause|conjunction|interjection|article|determiner|gender|plural|singular|parts of speech|one word|substitution|is a\/an|used as a\/an|here .* is a/i.test(lowQ)) return { subject: 'english', topic: 'Parts of Speech' };
    if (/tense|conditional|would have|had been|as if/i.test(lowQ)) return { subject: 'english', topic: 'Tense & Conditionals' };
    if (!/\b(word|sentence|speech|blank|underlined|meaning|synonym|antonym|verb|noun|adjective|adverb|preposition)\b/i.test(lowQ) &&
        (/[=×÷√²³]|\d\s*[+\-*\/]\s*\d|\b(ratio|percentage|triangle|circle|angle|rectangle|average|equation|probability|sum of|perimeter|radius|simple interest|compound interest|profit|loss)\b/i.test(lowQ) &&
         !/probability sampling|growing area of a long bone/i.test(lowQ))) {
      return { subject: 'math', topic: 'পাটিগণিত ও সমস্যা সমাধান' };
    }
    if (/blood|coagulation|acidosis|intravenous|burn patient|buffer system|vitamin|photosynthesis|long bone|probability sampling|planet|solar system|atom|electron|acid|voltage/i.test(lowQ)) {
      return { subject: 'science', topic: /blood|coagulation|acidosis|intravenous|burn patient|buffer system|vitamin|photosynthesis|long bone|probability sampling/i.test(lowQ) ? 'জীববিজ্ঞান, মানবদেহ ও পুষ্টি' : 'পদার্থবিজ্ঞান ও শক্তি' };
    }
    if (/ecosystems|earth’s surface|earth's surface/i.test(lowQ)) return { subject: 'geography', topic: 'ভূগোল, জলবায়ু ও দুর্যোগ' };
    if (/capital of|currency of|headquarter|parliament|president|prime minister|united nations|saarc|oic|nato|nobel|world war/i.test(lowQ)) return { subject: 'international', topic: 'দেশ, রাজধানী ও আন্তর্জাতিক তথ্য' };
    return { subject: 'english', topic: 'Grammar & Usage' };
  }

  // 6. MENTAL ABILITY (includes analogy, clock, series, calendar, direction, mirror, English spelling in Bengali!)
  if (/আয়নায়|আয়নার|দর্পণে|ঘড়ির কাঁটা|ঘড়িতে এখন|কোনটি ভিন্ন|রক্তের সম্পর্ক|মামার|ভাগিনা|ভাতিজা|পিতার পুত্র|আজ যদি|সোমবার হলে|বার হবে|আগামী পরশু|গতকালের আগের দিন|তার জন্মদিন|লুপ্ত সংখ্যা|পরবর্তী সংখ্যা|পরের সংখ্যাটি|সিরিজের ফাঁকা|নম্বর সিরিজে|সংখ্যা শ্রেণির|প্রশ্নবোধক চিহ্ন|প্রশ্নবোধক স্থানে|প্রশ্ন-চিহ্নিত|ধারাটির পরবর্তী|ধারার .* সংখ্যা|ধারার অষ্টম|ধারার পরবর্তী অক্ষর|সাদৃশ্য|এনালজি|সাংকেতিক ভাষায়|কোডিং|কোন দিকে মুখ|হেঁটে ডান দিকে|উত্তর দিকে|দক্ষিণ দিকে|পূর্ব দিকে|পশ্চিম দিকে|মানসিক দক্ষতা|সঠিক ইংরেজি বানান|শুদ্ধ ইংরেজি বানান|যান্ত্রিক গিয়ার|ইংরেজি বর্ণমালার ধারাবাহিক|অর্থবোধক শব্দ তৈরি|পুনর্বিন্যাস করে|যদি [A-Z]+(?:\s*=\s*[A-Z]+|\s+অর্থ)|DRIVE is to|:\s*\?|::/.test(q)) {
    return { subject: 'mental', topic: 'মানসিক দক্ষতা ও যুক্তিবিজ্ঞান' };
  }

  // 7. ETHICS, VALUES & GOVERNANCE (never match অর্থনৈতিক, কূটনৈতিক, রাজনৈতিক, তথ্য অধিকার আইন, সিভিল সার্ভিস ক্যাডার/বিসিএস!)
  if (/সুশাসন|দুর্বল শাসন|মূল্যবোধ|(?<!অর্থ|কূট|রাজ|ভৌগোলিক|সামাজিক)নৈতিক|জবাবদিহিতা|স্বচ্ছতা|আইনের শাসন|পেশাগত নৈতিকতা|কর্তব্যবোধ|কর্তব্যের জন্য|শর্তহীন আদেশ|সদগুণ|উপযোগবাদ|আমলাতন্ত্র|ই-গভর্ন্যান্স|সুশীল সমাজ|শুদ্ধাচার|উত্তম শাসন|দুর্নীতি প্রতিরোধ|দুর্নীতি দমন|ট্রান্সপারেন্সি ইন্টারন্যাশনাল|রাষ্ট্রের চতুর্থ স্তম্ভ|সংস্কৃতির উপাদান/.test(q) && !/অর্থনৈতিক|কূটনৈতিক|রাজনৈতিক|ক্যাডার সংখ্যা|পরীক্ষা সর্বপ্রথম/.test(q)) {
    return { subject: 'ethics', topic: 'নৈতিকতা, মূল্যবোধ ও সুশাসন' };
  }

  // 8. MATH (strictly guarded against ব্যাসবাক্য, মুনাফা শব্দ, ট্রেনিং, বীরত্বসূচক, গড় বৃষ্টিপাত, গড় আয়ু, পতাকার অনুপাত, সুন্দরবনের আয়তন!)
  const isNotMathGk = /বাজেট|অর্থবছর|অর্থনৈতিক সমীক্ষা|জিডিপি|রপ্তানি|মাথাপিছু|ভোট|সংসদ|অনুচ্ছেদ|সংশোধনী|নির্বাচন|জনশুমারি|আদমশুমারি|বৃষ্টিপাত|গড় আয়ু|পতাকার দৈর্ঘ্য|সুন্দরবনের আয়তন|নিঝুম দ্বীপের আয়তন|মেট্রোপলিটন এলাকার আয়তন|বেগম রোকেয়া পদক|রোকেয়া পদক|নোবেল|বিশ্বকাপ|অলিম্পিক|আসন সংখ্যা|চুক্তি|সম্মেলন|জাতিসংঘ|ব-দ্বীপ|বাগধারা|ব্যাসবাক্য|বীরত্বসূচক|ট্রেনিং|যন্ত্রের নাম|কোন্ ভাষা থেকে|কোন ভাষা থেকে|মোটর সাইকেল|কার্বোহাইড্রেট|উচ্চ পর্বতের|Guantanamo|Kurdistan|remittance|One Big Beautifull|Sustainable Development/i.test(q);
  if (!isNotMathGk && (
    /ত্রিভুজ|চতুর্ভুজ|পঞ্চভুজ|ষড়ভুজ|বৃত্ত|বর্গক্ষেত্র|আয়তক্ষেত্র|আয়তাকার|রম্বস|সামান্তরিক|ট্রাপিজিয়াম|সুষম বহুভুজ|ব্যাসার্ধ|ব্যাস(?!বাক্য)|পরিধি|পরিসীমা|ক্ষেত্রফল|আয়তন|ঘনক|সিলিন্ডার|গোলক|উন্নতি কোণ|অবনতি কোণ|সন্নিহিত কোণ|পূরক কোণ|সম্পূরক কোণ|সমান্তরাল রেখা|°|ল\.\s*সা\.\s*গু|গ\.\s*সা\.\s*গু|লসাগু|গসাগু|মৌলিক সংখ্যা|স্বাভাবিক সংখ্যা|বাস্তব সংখ্যা|মূলদ|অমূলদ|পূর্ণসংখ্যা|পূর্ণ সংখ্যা|পূর্ণ\s*বর্গ|ক্রমিক সংখ্যা|লঘিষ্ঠ সংখ্যা|ক্ষুদ্রতম সংখ্যা|বৃহত্তম সংখ্যা|সবচেয়ে ছোট|দুটি সংখ্যার|তিনটি সংখ্যার|দশটি সংখ্যার|দুই অংক বিশিষ্ট|ভাজক আছে|অনুপাত|সমানুপাত|মিশ্রণ|শতকরা|সুদ|মুনাফা|লাভ হবে|ক্ষতি হবে|লাভ করতে|ক্ষতি হয়|ক্ষতিতে বিক্রি|ক্রয়মূল্য|বিক্রয়মূল্য|গড় কত|সমান্তর ধারা|গুণোত্তর ধারা|সমান্তর অনুক্রম|গুণোত্তর অনুক্রম|ধারাটির|ধারাটিতে|ধারার\s+\S+\s*পদ|সমাবেশ|বিন্যাস|সম্ভাব্যতা|লগারিদম|সূচক|ফাংশন|সেট|ভেনচিত্র|ম্যাট্রিক্স|নির্ণায়ক|উৎপাদক|সমীকরণ|অসমতা|বর্গমূল|ঘনমূল|ভগ্নাংশ|ভগ্নাংটি|দশমিক|নৌকা ও স্রোত|স্রোতের অনুকূলে|ট্রেন(?!িং)|গতিবেগ|পিতার বয়স|পুত্রের বয়স|স্ত্রীর বয়স|বয়সের অনুপাত|প্রথম পদটি|তৃতীয় পদ|দশম পদ|ষষ্ঠ.*পদ|অবশেষে থাকবে|কোন সংখ্যার|কোন সংখ্যাটি|কোনো সংখ্যার|একটি সংখ্যা|কয়টি সংখ্যা|সংখ্যাটি [a-z] হতে|চারটি সমান বাহু|এক মিটার সমান|১ মিটার কত|প্রতি ফুট দড়ি|কত ফুট|কত ইঞ্চি|ফুট দূরে|কত দিন লাগবে|কত দিনে|কতজন শ্রমিকের|জন শ্রমিক|জন তাঁতী|জন খেলোয়াড়|জন পুরুষ|কাপড় বুনতে|দ্বিগুণ কাজ করতে|একত্রে.*কাজ|কি\.?মি\.?\s*পথ পাড়ি|লম্বা একটি বাঁশ|বাড়িটি.*উঁচু|মইয়ের|শূন্যস্থানে সংখ্যাটি|নিচের চিত্রে|n সংখ্যক প্রশ্নের|দ্বারা বিভাজ্য|x এর মান কত|মিলিগ্রামে কত কিলোগ্রাম|কাঠের টুকরোর|সরল রেখার ওপর|মোট সম্পত্তির|সাবানের আকার|আধুলি.*সিকি|সম্পদের \d+%|মাসিক বিল|ফাঁকা সেট|সদস্য সংখ্যা কত|P\(A\)|ঘন্টা .* মিনিট .* অংশ|কয়টি বল|কমপক্ষে কয়টি|x > y|0 < x < 1|\b(sin|cos|tan|log\d*)\b|\b\d+[xyz]\b|x[234]\s*[+\-–]|x\/y|4x\+4x|\|[^|]*x[^|]*\|/.test(q) ||
    (/[০-৯0-9]/.test(q) && /[=×÷√²³]|মান কত|মান নিচের কোনটি|সমাধান কত|সমান কত|কত টাকা|কত শতাংশ|কত লিটার|কত মিটার|কত বর্গ|কত ডিগ্রি|কত ঘণ্টা|কত দিনে|কতজন/.test(q))
  )) {
    if (/ত্রিভুজ|চতুর্ভুজ|পঞ্চভুজ|ষড়ভুজ|বৃত্ত|বর্গক্ষেত্র|আয়তক্ষেত্র|আয়তাকার|সরল রেখার ওপর|সরলরেখা|∠|রম্বস|সামান্তরিক|ট্রাপিজিয়াম|সন্নিহিত কোণ|পূরক কোণ|সম্পূরক কোণ|কোণের|সমান্তরাল রেখা|চারটি সমান বাহু|ব্যাসার্ধ|ব্যাস(?!বাক্য)|পরিধি|পরিসীমা|ক্ষেত্রফল|আয়তন|ঘনক|সিলিন্ডার|গোলক|সাবানের আকার|পিথাগোরাস|নিচের চিত্রে|\b(sin|cos|tan)\b|ডিগ্রি|°/.test(q)) {
      return { subject: 'math', topic: 'জ্যামিতি, পরিমিতি ও ত্রিকোণমিতি' };
    }
    if (/মৌলিক|ল\.\s*সা\.\s*গু|গ\.\s*সা\.\s*গু|লসাগু|গসাগু|স্বাভাবিক|মূলদ|অমূলদ|পূর্ণসংখ্যা|বিভাজ্য|ভাজক|ভগ্নাংশ|ভগ্নাংটি|দশমিক|বর্গমূল|ক্রমিক সংখ্যা|লঘিষ্ঠ সংখ্যা|ক্ষুদ্রতম|সবচেয়ে ছোট|বৃহত্তম সংখ্যা|দুই অংক/.test(q)) {
      return { subject: 'math', topic: 'সংখ্যা, ল.সা.গু ও গ.সা.গু' };
    }
    if (/লাভ|ক্ষতি|ক্রয়মূল্য|বিক্রয়মূল্য|শতকরা|%/.test(q)) return { subject: 'math', topic: 'শতকরা ও লাভ-ক্ষতি' };
    if (/সুদ|মুনাফা|আসল|সুদে-আসলে/.test(q)) return { subject: 'math', topic: 'সরল ও যৌগিক মুনাফা' };
    if (/অনুপাত|সমানুপাত|মিশ্রণ|পানি ও|কেরোসিন|অ্যাসিড ও/.test(q)) return { subject: 'math', topic: 'অনুপাত ও মিশ্রণ' };
    if (/(\bধারাটি|\bধারাটিতে|ধারার\s+\S+\s*পদ|সমান্তর|গুণোত্তর|শূন্যস্থানে সংখ্যাটি|সম্ভাব্যতা|বিন্যাস|সমাবেশ|ফ্যাক্টোরিয়াল|খেলোয়াড়|পুরুষ ও ৪ জন|গড়|সমষ্টি|যোগফল|গুণফল|বর্গের অন্তর)/.test(q) && !/[xyz]\s*[+\-–=\^²³\/]/.test(q)) {
      return { subject: 'math', topic: 'ধারা, গড় ও সম্ভাব্যতা' };
    }
    if (/\blog\d*\b|লগ|সূচক|ফাংশন|সেট|P\(A\)|উৎপাদক|সমীকরণ|অসমতা|x > y|0 < x < 1|পূর্ণ\s*বর্গ|ভাগশেষ কত|x এর মান কত|\b\d+[xyz]\b|[xyz]\s*[\+\-–=\^²³234\/]|\|[^|]*x[^|]*\|/.test(q)) {
      return { subject: 'math', topic: 'বীজগণিত, সূচক ও লগারিদম' };
    }
    return { subject: 'math', topic: 'পাটিগণিত ও সমস্যা সমাধান' };
  }

  // 9. BANGLA (STRICT substring guards — zero collisions with সরকারকে, আবিষ্কারক, জামাল নজরুল, সাধারণ সম্পাদক!)
  if (/চর্যাপদ|চর্যার|চর্য্যাগীতি|চর্যাচর্যবিনিশ্চয়|লুইপা|লুই ভণই|কাহ্নপা|ভুসুকুপা|সরহপা|শবরপা|ডোম্বীপা|হরপ্রসাদ শাস্ত্রী|সন্ধ্যাভাষা|সন্ধ্যা ভাষা|সান্ধ্যভাষা|আলো-আঁধারি|কাআ তরুবর|প্রাচীন যুগের কবি|বাংলা সাহিত্যের আদি|আদি নিদর্শন|আদি কবি/.test(q)) {
    return { subject: 'bangla', topic: 'চর্যাপদ ও প্রাচীন যুগ' };
  }
  if (/শ্রীকৃষ্ণকীর্তন|বড়ু চণ্ডীদাস|মঙ্গলকাব্য|মনসামঙ্গল|চণ্ডীমঙ্গল|অন্নদামঙ্গল|মুকুন্দরাম|ভারতচন্দ্র|বিজয়গুপ্ত|বৈষ্ণব পদাবলি|শাক্ত পদাবলি|পদাবলী|বিদ্যাপতি|চণ্ডীদাস|জ্ঞানদাস|গোবিন্দদাস|মর্সিয়া|পুঁথি|পাঁচালি|রোমান্টিক প্রণয়োপাখ্যান|শাহ মুহম্মদ সগীর|আলাওল|দৌলত কাজী|দৌলত উজির|পদ্মাবতী|ইউসুফ-জোলেখা|লোকসাহিত্য|মৈমনসিংহ গীতিকা|মৈয়মনসিংহ গীতিকা|পূর্ববঙ্গ গীতিকা|শূন্যপূরাণ|শূন্যপুরাণ|মধ্যযুগের|পরাগলী মহাভারত|গোরক্ষ বিজয়|তোহফা|বাউল গান/.test(q)) {
    return { subject: 'bangla', topic: 'মধ্যযুগ ও মঙ্গলকাব্য' };
  }
  if (/রবীন্দ্রনাথ|গীতাঞ্জলি|শেষের কবিতা|গোরা|ঘরে-বাইরে|চোখের বালি|বিসর্জন|রক্তকরবী|ডাকঘর|সোনার তরী|মানসী|বলাকা কাব্য|গল্পগুচ্ছ|সঞ্চয়িতা|নৌকাডুবি/.test(q) && !/আশীর্বাণী/.test(q)) {
    return { subject: 'bangla', topic: 'রবীন্দ্রনাথ ঠাকুর' };
  }
  if (/(?<!জামাল\s)নজরুল|অগ্নিবীণা|বিদ্রোহী কবিতা|প্রলয়োল্লাস|বিষের বাঁশি|সঞ্চিতা|বাঁধন-হারা|মৃত্যুক্ষুধা|কুহেলিকা|ধূমকেতু পত্রিকা|লাঙল পত্রিকা|ব্যথার দান/.test(q)) {
    return { subject: 'bangla', topic: 'কাজী নজরুল ইসলাম' };
  }
  if (/সন্ধি[\s\-]*বিচ্ছেদ|সন্ধি[\s\-]*সাধিত|বিসর্গসন্ধি|স্বরসন্ধি|ব্যঞ্জনসন্ধি|নিপাতনে সিদ্ধ|সন্ধির প্রধান সুবিধা|সন্ধি কোনটি|সন্ধির উদাহরণ/.test(q)) {
    return { subject: 'bangla', topic: 'সন্ধি বিচ্ছেদ' };
  }
  if (/সমাস|ব্যাসবাক্য|বহুব্রীহি|তৎপুরুষ|কর্মধারয়|দ্বন্দ্ব সমাস|অব্যয়ীভাব|দ্বিগু(?!ণ)/.test(q)) {
    return { subject: 'bangla', topic: 'সমাস' };
  }
  // STRICT কারক ও বিভক্তি — never match সরকারকে (সর+কারক+ে) or আবিষ্কারক (আবিষ্+কারক)!
  if (/(?<![সরআবিষ্])কারক(?!\w)|কারকে|(?<!\S)বিভক্তি|বিভক্তির|বিভক্তিযুক্ত/.test(q) && !/আবিষ্কারক|সরকারকে|সরকারের/.test(q)) {
    return { subject: 'bangla', topic: 'কারক ও বিভক্তি' };
  }
  if (/উপসর্গ|প্রত্যয়|কৃৎ প্রত্যয়|তদ্ধিত|কৃদন্ত|প্রকৃতি-প্রত্যয়|ধাতু কাকে বলে|কোন ধাতু/.test(q) && !/মৌলিক অধাতু|কোন ধাতু পানি|তাপ পরিবাহক|ফিলামেন্ট কি ধাতু/.test(q)) {
    return { subject: 'bangla', topic: 'উপসর্গ, প্রত্যয় ও ধাতু' };
  }
  if (/শুদ্ধ বানান|অশুদ্ধ বানান|সঠিক বানান|বানানটি শুদ্ধ|বানানটি প্রমিত|বানানটি সঠিক|বানানগুচ্ছ|কোন বানান|কোন্\s*বানান|প্রমিত বানান|বাংলা বানান|ভুল বানান|শুদ্ধ গঠন|শুদ্ধ বাক্য|অশুদ্ধ বাক্য|বাক্যটি শুদ্ধ|বাক্যটিতে কয়টি ভুল|বাক্যটি প্রয়োগগত|কোন্ বাক্যটি প্রয়োগগত|কোন বাক্যটি প্রয়োগগত|অপপ্রয়োগ|গুরুচণ্ডালী|বাহুল্য দোষ|বিরাম চিহ্ন|যতিচিহ্ন|কোলন|নিত্য মূর্ধণ্য|কোনটি অশুদ্ধ|কি কারণে অশুদ্ধ/.test(q)) {
    return { subject: 'bangla', topic: 'বানান ও বাক্য শুদ্ধি' };
  }
  if (/বাগধারা|বাগ্‌ধারা|বাগধারটি|বাগধারার|প্রবচন|প্রবাদ|এককথায়|এক কথায়|বাক্য সংকোচন|বাক্যাংশের সংক্ষিপ্ত রূপ|সম্প্রসারিত প্রকাশ|সংক্ষেপণ|অর্ধচন্দ্র|ব্যাঙের সর্দি|একাদশে বৃহস্পতি|কাক ভূষণ্ডি|রাবনের চিতা|গাছপাথর|শিব রাত্রির সলতে|ঠোঁট-কাটা|ইতরবিশেষ|কুসীদজীবী/.test(q)) {
    return { subject: 'bangla', topic: 'বাগধারা, প্রবাদ ও এককথায় প্রকাশ' };
  }
  if (/তদ্ভব|তৎসম|অর্ধতৎসম|অর্ধ-তৎসম|দেশী শব্দ|দেশি শব্দ|বিদেশি শব্দ|বিদেশী শব্দ|পর্তুগিজ শব্দ|পর্তুগিজ ভাষা|ফারসি শব্দ|ফারসি\?|আরবি শব্দ|ইংরেজি শব্দ|সমার্থক|সর্মাথক|প্রতিশব্দ|বিপরীতার্থক|বিপরীত শব্দ|পরিভাষা|পারিভাষিক শব্দ|দ্বিরুক্ত|দ্বিরুক্তি|ণত্ব বিধি|ণ-ত্ব|ষত্ব বিধি|ষ-ত্ব|যুক্তবর্ণ|ধ্বনি|রূপমূল|বাগযন্ত্র|ব্যঞ্জনদ্বিত্ব|বর্ণমালা|স্বরবর্ণ|ব্যঞ্জনবর্ণ|স্বরধ্বনি|ব্যঞ্জনধ্বনি|অঘোষ(?!\s*ণা)|ঘোষ\s*ধ্বনি|ঘোষ\s*ব্যঞ্জন|অল্পপ্রাণ|মহাপ্রাণ|নাসিক্য|তালব্য|ওষ্ঠ্য|দন্ত্য|মূর্ধন্য|অপিনিহিতি|অভিশ্রুতি|স্বরাগম|স্বরসঙ্গতি|বাংলা ভাষা গ্রহণ করেছে|বাংলা শব্দ ভাণ্ডারে|কোন ভাষা হতে|কোন ভাষার শব্দ|কোন ভাষা থেকে|মৌলিক শব্দ|সাধিত শব্দ|যৌগিক শব্দ|রূঢ়ি শব্দ|যোগরূঢ়|পুরুষবাচক শব্দ|শব্দটি|শব্দের অর্থ|শব্দের বাংলা অর্থ|শব্দ সাধন|বাংলা লিপির উৎস|বর্ণ হচ্ছে|বর্ণালী এবং|উপভাষা অঞ্চল|ভাষার ক্ষুদ্রতম একক|ভাষার অর্থযুক্ত|বাংলা ভাষার উদ্ভব|বাংলা ভাষার আদিস্তর|আদি অধিবাসীগণ|মাত্রার উপরের অংশ/.test(q) && !/গ্লাসনস্ত|Anatomy|Quarterly|Persona-non-grata|ল্যাটিন শব্দ/.test(q)) {
    return { subject: 'bangla', topic: 'শব্দভান্ডার ও ধ্বনিতত্ত্ব' };
  }
  if (/কবিতা|উপন্যাস|নাটক|ছোটগল্প|গল্পকারের|প্রবন্ধ|ছদ্মনাম|রচয়িতা|রচিয়তা|লেখক|কবি|সাহিত্যিক|(?<!সাধারণ\s)সম্পাদক|পত্রিকা|সবুজপত্র|সাময়িকপত্র|সনেট|মহাকাব্য|আত্মজীবনী|কাব্যগ্রন্থ|প্রহসন|কোন ধরনের রচনা|কোন জাতীয় রচনা|কী জাতীয় রচনার|জীবনী গ্রন্থ|বিষাদ সিন্ধু|অনল প্রবাহ|অনল-প্রবাহ|বাংলা একাডেমি|বাংলা একাডেমী|ঢাকা মুসলিম সাহিত্য|মাইকেল মধুসূদন|মধুসূদন দত্ত|বঙ্কিমচন্দ্র|শরৎচন্দ্র|জসীমউদ্|জসীম উদ্দীন|জীবনানন্দ|বিভূতিভূষণ|তারাশঙ্কর|মানিক বন্দ্যোপাধ্যায়|সৈয়দ ওয়ালীউল্লাহ|শওকত ওসমান|জহির রায়হান|হুমায়ূন আহমেদ|আহমদ ছফা|আখতারুজ্জামান ইলিয়াস|হাসান আজিজুল|শামসুর রাহমান|আল মাহমুদ|সুফিয়া কামাল|বেগম রোকেয়া|মীর মশাররফ|ফোর্ট উইলিয়াম|প্রমথ চৌধুরী|ঈশ্বরচন্দ্র|বিদ্যাসাগর|রামমোহন|দীনবন্ধু|মুনীর চৌধুরী|সেলিম আল দীন|সৈয়দ শামসুল হক|শহীদুল্লা কায়সার|আবু জাফর|সুকান্ত|ফররুখ আহমদ|সৈয়দ মুস্তফা সিরাজ|সাহিত্যের|বাংলা সাহিত্যে|বাংলা গদ্যের|বাংলা কথ্য ভাষার|ভোরের পাখি|অমিত্রাক্ষর|ছন্দ|কাব্য রচনা|গ্রন্থ কে রচনা|গ্রন্থটির প্রণেতা|গ্রন্থটি কার|গ্রন্থ নয়|গ্রন্থ কোনটি|গল্পটি কার|রচিত গ্রন্থ|কার রচনা|রচনাটি কার|রচনা করেন|গানের গীতিকার/.test(q) && !/রোকেয়া পদক|'Animal Liberation'|'Making of a Nation|'Untranquil Recollections|'Human Society|The Foreshadowing|A Long Walk to Freedom|ডিজ আর্মিং ইরাক|শাহনামা|নোবেল|আত্মঘাতী বাঙালি|আওয়ামী মুসলিম লীগ|মোঘল সম্রাট|Political Ideals|Utilitarianism|কম-দামে কেনা/.test(q)) {
    return { subject: 'bangla', topic: 'আধুনিক বাংলা সাহিত্য ও লেখক' };
  }
  if (/ব্যাকরণ|বিশেষ্য|বিশেষণ|সর্বনাম|অব্যয়|ক্রিয়াপদ|ক্রিয়ার|যৌগিক কাল|উদ্দেশ্য|বিধেয়|বাচ্য|(?<!কার\s)উক্তি|যৌগিক বাক্য|সরল বাক্য|জটিল বাক্য|মিশ্র বাক্য|কোন ধরনের বাক্য|কোন জাতীয় বাক্য|কোন শ্রেণীর|কোন বাক্য|কোন্ ধরণের বাক্য|বাক্য কোন ধরনের|বাক্যের দুটি অংশ|বাক্যের ক্ষুদ্রতম|বাক্যের তিনটি গুণ|বাক্যের গুণ|বাক্যের বৈশিষ্ট্য|বাক্যের মধ্যে শব্দ|সাধু ভাষা|চলিত ভাষা|অস্তিবাচক|অস্থিবাচক|নেতিবাচক|সমোচ্চারিত|অনুজ্ঞা|অনুসর্গ|বচন|লিঙ্গ|পদ প্রকরণ|ব্যাকরণিক|বলক|স্বরান্ত|ব্যঞ্জনান্ত|অক্ষরকে|বাক্যটির|ব্যবহার কি অর্থে|কোন অর্থে ব্যবহৃত|কোন পদ|শব্দার্থ অনুসারে|কোন প্রক্রিয়ায় গঠিত|বিভক্তহীন নাম শব্দ/.test(q) && !/জ্ঞান হয় পুণ্য|মানুষ হও|দর্শন হচ্ছে ধর্ম/.test(q)) {
    return { subject: 'bangla', topic: 'বাংলা ব্যাকরণ ও বাক্যতত্ত্ব' };
  }

  // 10. GENERAL SCIENCE (Physics & Chemistry — guarded against প্রতিফলন ঘটেছে, প্রতিরোধ, মোটর সাইকেল, শিক্ষার্থীর, চাপ সৃষ্টিকারী!)
  if (/পরমাণু|ইলেকট্রন|প্রোটন|নিউট্রন|আইসোটোপ|তেজস্ক্রিয়|অ্যাসিড|এসিড|(?<!শিক্ষা|বর্ণশিক্ষা)ক্ষার(?!্থী)|ক্ষারকীয়|লবণ|pH|PH হলো|অ্যানোড|ধাতু|সংকর|পিতল|ব্রোঞ্জ|ইস্পাত|স্টেইনলেস|স্বর্ণের খাদ|মিথেন|হাইড্রোজেন|নাইট্রোজেন|অক্সিজেন|কার্বন ডাই|ড্রাইসেল|শুষ্ক বরফ|ড্রাই আইস|ভারী পানি|মৃদু পানি|নদীর পানির|হালকা গ্যাস|কাঁদুনে গ্যাস|অ্যালুমিনিয়াম সালফেট|পানিতে দ্রবীভূত|ব্যাটারিতে|ইলেকট্রোড|সোডিয়াম এসিটেট|রাসায়নিক|জারক পদার্থ|জারণ|বিজারণ|গ্যাসীয়|মৌলিক পদার্থ|যৌগিক পদার্থ|কঠিন পদার্থ বিশুদ্ধ|পানির অণু|কি গ্যাস|কী গ্যাস|কোন গ্যাসটি|CNG এর অর্থ|ফারমেন্টেশন|সারের নাম/.test(q) && !/সার কারখানায়/.test(q)) {
    return { subject: 'science', topic: 'রসায়ন ও পদার্থের গঠন' };
  }
  if (/বিদ্যুৎ|তড়িৎ|বৈদ্যুতিক|সার্কিট ব্রেকার|ভোল্টেজ|ভোল্ট|(?<!প্রতি)রোধ|অ্যাম্পিয়ার|ওয়াট|চুম্বক|চৌম্বক|প্রতিফলন(?!\s*ঘটেছে)|প্রতিসরণ|লেন্স|দর্পণ|মুখ্য বর্ণ|মৌলিক বর্ণ|মৌলিক রং|প্রাথমিক রং|লাল আলোতে|দৃশ্যমান বর্ণালি|আলোক তরঙ্গ|আলোর পালস|আলোকবর্ষ|রংধনু|আলো আসতে|বৈঠা বাঁকা|পানির ছোট ফোটা|বরফ পানিতে ভাসে|সম্পূর্ণভাবে ডুবালে|শব্দের গতি|শব্দের বেগ|শব্দের তীব্রতা|শব্দতরঙ্গ|শব্দশক্তিতে|শব্দ শোনার পরে|শব্দদূষণ|শ্রাব্য|প্রতিধ্বনি|ডেসিবেল|কম্পাঙ্ক|তাপমাত্রা|উত্তাপ|স্ফুটনাংক|গলনাংক|পাহাড়ের উপর রান্না|(?<!র)চাপ(?!\s*সৃষ্টিকারী)|প্যাসকেল|মহাকর্ষ|মাধ্যাকর্ষণ|অভিকর্ষ|মৌলিক বল|কাজ ও বলের একক|MKS পদ্ধতি|লম্বালম্বি শক্তি|চন্দ্রে কোনো বস্তুর ওজন|জ্বালানি|জীবাশ্ম|বায়োগ্যাস|নবায়নযোগ্য|সৌরশক্তি|সৌরচুল্লি|সূর্যে শক্তি|পারমাণবিক|ফিউশন|ফিশন|মোটর(?!\s*সাইকেল)|মটর|জেনারেটর|ট্রান্সফর্মার|ট্রান্সফরমার|পারস্পরিক আবেশ|অর্ধ-পরিবাহী|এক্স-রে|রঞ্জন রশ্মি|রশ্মি ব্যবহৃত|রেডিয়ে|MRI|আল্ট্রাসাউন্ড|মাইক্রোওয়েভ ওভেন|বজ্রপাত|বিজলী চমকায়|রাডার|বেতার তরঙ্গ|টেলিভিশনে যে তরঙ্গ|গতি নির্ণায়ক যন্ত্র|আর্দ্রতা মাপার|অ্যালটিমিটার|ফ্যাদোমিটার|সমুদ্রের গভীরতা|মহাশূন্য|(?<!জন্ম)গ্রহ(?!ণ)|কেপলার|নক্ষত্র|ছায়াপথ|ধূমকেতু|সূর্যগ্রহণ|চন্দ্রগ্রহণ|সৌরদীপ্ত|প্রেসার কুকার|বিগ ব্যাং|ব্ল্যাক হোল|আপেক্ষিকতা|টানা তারের|গ্যালিলিও/.test(q) && !/বাংলাদেশে বিদ্যুৎ|সৌরবিদ্যুৎ কেন্দ্র|বাঙালি বিজ্ঞানী/.test(q)) {
    return { subject: 'science', topic: 'পদার্থবিজ্ঞান ও শক্তি' };
  }

  // 11. BANGLADESH AFFAIRS
  if (/মুক্তিযুদ্ধ|বীরশ্রেষ্ঠ|বীর উত্তম|বীর বিক্রম|বীরত্বসূচক|সেক্টর|১৯৭১|মুজিবনগর|স্বাধীনতার ঘোষণাপত্র|স্বাধীনতা ঘোষণা|স্বাধীনতার প্রথম ডাকটিকিট|অপারেশন সার্চলাইট|যৌথ বাহিনী|৭ই মার্চ|স্বদেশ প্রত্যাবর্তন|২৬ মার্চ|১৬ ডিসেম্বর|১০ এপ্রিল|১৭ এপ্রিল|বঙ্গবন্ধু|শেখ মুজিবুর রহমান|জাতির পিতা|জয় বাংলা|শহীদ বুদ্ধিজীবী|স্বাধীনতা পদক|একাত্তরের চিঠি/.test(q) && !/বন্যা|বন্যার/.test(q)) {
    return { subject: 'bangladesh', topic: 'মুক্তিযুদ্ধ ও ১৯৭১' };
  }
  if (/সংবিধান|অনুচ্ছেদ|তফসিল|সংশোধনী|ন্যায়পাল|অ্যাটর্নি জেনারেল|মৌলিক অধিকার|সংবাদপত্রের স্বাধীনতা|রাষ্ট্রপরিচালনার মূলনীতি|তত্ত্বাবধায়ক|জাতীয় সংসদ|রাষ্ট্রপতি|প্রধানমন্ত্রী|নির্বাচন কমিশন|পিএসসি|সরকারি কর্ম কমিশন|স্থানীয় সরকার|মানি লন্ডারিং/.test(q) && !/কোন দেশের|যুক্তরাষ্ট্রের/.test(q)) {
    return { subject: 'bangladesh', topic: 'সংবিধান ও শাসনব্যবস্থা' };
  }
  if (/১৯৫২|ভাষা আন্দোলন|একুশে ফেব্রুয়ারি|একুশে পদক|ছয় দফা|৬\s*[\-\s]?দফা|২১\s*[\-\s]?দফা|১৯৬৬|১৯৬৯|গণঅভ্যুত্থান|১৯৭০|আগরতলা|যুক্তফ্রন্ট|১৯৫৪|রাষ্ট্রভাষা|আন্তর্জাতিক মাতৃভাষা দিবস|আর্ন্তজাতিক মাতৃভাষা দিবস|আওয়ামী মুসলিম লীগ|স্বায়ত্তশাসনের/.test(q)) {
    return { subject: 'bangladesh', topic: 'ভাষা আন্দোলন ও স্বাধিকার সংগ্রাম' };
  }
  if (/মুঘল|পাল বংশ|সেন বংশ|সুলতানি|পলাশী|চিরস্থায়ী|বঙ্গভঙ্গ|বখতিয়ার|ইলিয়াস শাহ|শায়েস্তা|সম্রাট আকবর|হুমায়ুন|জাহাঙ্গীর|ইসলাম খান|কর্নওয়ালিস|পর্তুগিজ|ইস্ট ইন্ডিয়া|সিপাহি|ফকির-সন্ন্যাসী|ফরায়েজী|তেভাগা|তিতুমীর|জমিদারি দখল|হরিকেল|চন্দ্রদ্বীপ|পাহাড়পুর|মহাস্থান|সোমপুর|ময়নামতি|শালবন|ষাটগম্বুজ|কান্তজীউ|তারা মসজিদ|লালবাগ|আহসান মঞ্জিল|ঢাকা বিশ্ববিদ্যালয়|ঢাকায়|বাঙ্গাল|বাঙ্গালাহ|নবাব|বাংলার প্রাচীনতম/.test(q)) {
    return { subject: 'bangladesh', topic: 'বাংলার ইতিহাস ও ঐতিহ্য' };
  }
  if (/বাংলাদেশ|Bangladesh|ঢাকা|চট্টগ্রাম|সিলেট|রাজশাহী|খুলনা|বরিশাল|রংপুর|ময়মনসিংহ|কুমিল্লা|বগুড়া|নারায়ণগঞ্জ|সাতক্ষীরা|কক্সবাজার|টেকনাফ|তেঁতুলিয়া|যশোর|দিনাজপুর|সেন্টমার্টিন|সুন্দরবন|নিঝুম দ্বীপ|দহগ্রাম|মুহুরীর চর|প্রান্তিক হ্রদ|শুভলং|প্লাস্টোসিন চত্বরভূমি|ব-দ্বীপ পরিকল্পনা|রেল যোগাযোগ|পদ্মা|মেঘনা|যমুনা|ব্রহ্মপুত্র|কর্ণফুলী|তিস্তা|হালদা|জিডিপি|বাজেট|বাংলাদেশ ব্যাংক|রেমিট্যান্স|রপ্তানি|রপ্তানী|পোশাক শিল্প|পাট|ধান|গম|কলা|চা|সার কারখানায়|ফসলের উন্নত জাত|ফসলের একটি প্রকার|খনিজ|গ্যাসক্ষেত্র|চীনামাটি|তিতাস|বড়পুকুরিয়া|বিজয়পুর|রূপপুর|মেট্রোরেল|জনশুমারি|আদমশুমারি|সাক্ষরতার হার|উপজাতি|ক্ষুদ্র নৃ-গোষ্ঠী|চাকমা|মারমা|সাঁওতাল|গারো|হাজং|রাখাইন|ভাস্কর্য|অপরাজেয় বাংলা|সংশপ্তক|স্মৃতিসৌধ|শহীদ মিনার|লোকশিল্প|জাদুঘর|জাতীয় সংগীত|র‍্যাব|কোন জেলা|কোন উপজেলা|কোন বিভাগে|সৌরবিদ্যুৎ কেন্দ্র|ভূ-উপগ্রহ কেন্দ্র/.test(q)) {
    if (/জিডিপি|বাজেট|বাংলাদেশ ব্যাংক|রেমিট্যান্স|রপ্তানি|রপ্তানী|পোশাক শিল্প|পাট|ধান|গম|কলা|চা|ফলের|ফসলের|সার কারখানায়|খনিজ|খনি প্রকল্প|গ্যাস|চীনামাটি|কয়লা|বিদ্যুৎ|মেট্রোরেল|জনশুমারি|আদমশুমারি|সাক্ষরতার হার|গড় আয়ু/.test(q)) {
      return { subject: 'bangladesh', topic: 'অর্থনীতি, কৃষি ও সম্পদ' };
    }
    if (/উপজাতি|ক্ষুদ্র নৃ-গোষ্ঠী|চাকমা|মারমা|সাঁওতাল|গারো|হাজং|রাখাইন|ভাস্কর্য|অপরাজেয়|সংশপ্তক|স্মৃতিসৌধ|শহীদ মিনার|লোকশিল্প|জাদুঘর|জাতীয় সংগীত/.test(q)) {
      return { subject: 'bangladesh', topic: 'সংস্কৃতি, নৃ-গোষ্ঠী ও স্থাপত্য' };
    }
    if (/নদী|হাওর|বিল|হ্রদ|ঝরনা|দ্বীপ|ছিটমহল|সীমান্ত|সমুদ্র সীমা|আয়তন|জেলা|বিভাগ|উপজেলা|পাহাড়|বন্দর|সমুদ্রসীমা|চত্বরভূমি|ব-দ্বীপ|রেল যোগাযোগ|বৃষ্টিপাত/.test(q)) {
      return { subject: 'bangladesh', topic: 'বাংলাদেশের ভৌগোলিক পরিচয়' };
    }
    return { subject: 'bangladesh', topic: 'বাংলাদেশ বিষয়াবলি (সাধারণ)' };
  }

  // 12. INTERNATIONAL AFFAIRS
  if (/জাতিসংঘ|নিরাপত্তা পরিষদ|সাধারণ পরিষদ|মহাসচিব|ইউনেস্কো|ইউনিসেফ|বিশ্বব্যাংক|আইএমএফ|IMF|WHO|FAO|ILO|WTO|আন্তর্জাতিক আদালত|সদর দপ্তর|রোম সংবিধি|Rome Statute|Sustainable Development/.test(q)) {
    return { subject: 'international', topic: 'জাতিসংঘ ও আন্তর্জাতিক সংস্থা' };
  }
  if (/সার্ক|SAARC|আসিয়ান|ASEAN|ইউরোপীয় ইউনিয়ন|ওআইসি|OIC|ন্যাটো|NATO|ব্রিকস|BRICS|বিমসটেক|কমনওয়েলথ|ওপেক|OPEC|G-7|Group of Seven|আরব লীগ|ন্যাম|NAM|আফ্রিকান ইউনিয়ন|ইসলামী সম্মেলন/.test(q)) {
    return { subject: 'international', topic: 'আঞ্চলিক ও বহুপাক্ষিক জোট' };
  }
  if (/বিশ্বযুদ্ধ|মহাযুদ্ধে|হিটলার|হিরোশিমা|নাগাসাকি|স্নায়ুযুদ্ধ|ফরাসি বিপ্লব|রুশ বিপ্লব|ব্যাবিলন|ট্রয়|মেসোপটেমিয়া|মিশরীয়|গ্রিক|রোমান|সভ্যতা|মুক্তি সংগ্রাম|লিগ অব নেশনস|ভার্সাই|বেলফোর ঘোষণা|সুয়েজ খাল|জুলিয়াস সীজার/.test(q)) {
    return { subject: 'international', topic: 'বিশ্ব ইতিহাস ও সভ্যতা' };
  }
  if (/রাজধানী|মুদ্রা|পার্লামেন্ট|কোন দেশের জাতীয় সংসদ|প্রণালী|সীমারেখা|নোবেল|পুরস্কার|অলিম্পিক|বিশ্বকাপ|ফিফা|সংবাদ সংস্থা|বিমানবন্দর|সমুদ্রবন্দর|ব্যাডমিন্টন/.test(q)) {
    return { subject: 'international', topic: 'দেশ, রাজধানী ও আন্তর্জাতিক তথ্য' };
  }

  // 13. CURATED EXPLANATION TIE-BREAKER (only for questions still falling into international catch-all!)
  if (expl) {
    if (/বাংলা বর্ণমালায়|বাংলা ব্যাকরণে|ধ্বনি পরিবর্তনের|বানানটি ভুল|বানানটি শুদ্ধ|সঠিক বানান|বিরামচিহ্ন|বাক্যের বৈশিষ্ট্য/.test(expl)) {
      return { subject: 'bangla', topic: 'শব্দভান্ডার ও ধ্বনিতত্ত্ব' };
    }
    if (/বাগধারাটি|বাগধারাটির|বাগধারা,/.test(expl)) {
      return { subject: 'bangla', topic: 'বাগধারা, প্রবাদ ও এককথায় প্রকাশ' };
    }
    if (/বাংলা সাহিত্যের|বাংলা সাহিত্যে|উপন্যাসটি|কাব্যগ্রন্থ|ছোটগল্প/.test(expl) && !/ইংরেজি সাহিত্য|নোবেল/.test(expl)) {
      return { subject: 'bangla', topic: 'আধুনিক বাংলা সাহিত্য ও লেখক' };
    }
    if (/নৈতিকতা|মূল্যবোধ|সুশাসন|উপযোগবাদ/.test(expl) && !/অর্থনৈতিক সমুদ্রসীমা|কূটনৈতিক|বিসিএস|ক্যাডার|পাকাতান/.test(q)) {
      return { subject: 'ethics', topic: 'নৈতিকতা, মূল্যবোধ ও সুশাসন' };
    }
    if (/কম্পিউটার সায়েন্সের|ডাটা স্ট্রাকচারে|অপারেটিং সিস্টেম|ম্যালওয়্যার|ইনপুট ডিভাইস|আউটপুট ডিভাইস/.test(expl)) {
      return { subject: 'computer', topic: 'কম্পিউটার হার্ডওয়্যার ও মৌলিক তথ্য' };
    }
    if (/একটি অকোষীয়|জেনেটিক|রোগ প্রতিরোধ|রসায়ন|তড়িৎ চুম্বকীয়/.test(expl)) {
      return { subject: 'science', topic: 'পদার্থবিজ্ঞান ও শক্তি' };
    }
  }

  void ans;
  return { subject: 'international', topic: 'আন্তর্জাতিক রাজনীতি ও বিশ্ব' };
}

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const overrides = JSON.parse(fs.readFileSync(OVERRIDES_PATH, 'utf8'));

let movedCount = 0;
let totalQs = 0;
let totalCurated = 0;
let totalWithExpl = 0;
const chapterIndex = new Map();
const movedSamples = [];
const flow = {};

for (const ed of manifest.editions) {
  const edPath = path.join(DATA_DIR, `bcs-${ed.number}.json`);
  const qs = JSON.parse(fs.readFileSync(edPath, 'utf8'));
  let changed = false;
  const subjCounts = {};
  let edCurated = 0;
  let edExpl = 0;

  for (const q of qs) {
    totalQs++;
    const next = classify(q, overrides);
    if (next.subject !== q.subject || next.topic !== q.topic) {
      const fk = `${q.subject} -> ${next.subject}`;
      flow[fk] = (flow[fk] || 0) + 1;
      if (movedSamples.length < 30) {
        movedSamples.push(`[${q.id}] ${q.subject}/${q.topic} -> ${next.subject}/${next.topic} | ${q.question.slice(0, 50)}`);
      }
      q.subject = next.subject;
      q.topic = next.topic;
      changed = true;
      movedCount++;
    }

    subjCounts[q.subject] = (subjCounts[q.subject] || 0) + 1;
    if (q.analysisDepth === 'curated') { edCurated++; totalCurated++; }
    if (q.analysisDepth === 'curated' || q.analysisDepth === 'full') { edExpl++; totalWithExpl++; }

    const ck = `${q.subject}::${q.topic}`;
    if (!chapterIndex.has(ck)) {
      chapterIndex.set(ck, { subject: q.subject, topic: q.topic, items: [], editions: new Set() });
    }
    const ce = chapterIndex.get(ck);
    ce.items.push(q);
    ce.editions.add(ed.number);
  }

  if (changed) fs.writeFileSync(edPath, JSON.stringify(qs));
  ed.subjectCounts = subjCounts;
  ed.withExplanationCount = edExpl;
  ed.analysisLevel = edCurated === qs.length ? 'curated' : edExpl >= qs.length * 0.8 ? 'full' : 'smart';
}

// Rebuild chapters.json cleanly (deduplicated per chapter, matching build_bcs_bank.js)
const DEPTH_RANK = { curated: 3, full: 2, smart: 1 };
const chaptersArr = [...chapterIndex.values()]
  .map((c) => {
    const byKey = new Map();
    for (const q of c.items) {
      const ans = q.options[q.correctIndex]?.text || '';
      const key = `${normalizeTerm(q.question)}::${normalizeTerm(ans)}`;
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push(q);
    }
    const deduped = [];
    for (const group of byKey.values()) {
      group.sort((a, b) => {
        const ra = DEPTH_RANK[a.analysisDepth || 'smart'] || 0;
        const rb = DEPTH_RANK[b.analysisDepth || 'smart'] || 0;
        if (rb !== ra) return rb - ra;
        return (Number(b.examId.replace('bcs-', '')) || 0) - (Number(a.examId.replace('bcs-', '')) || 0);
      });
      deduped.push(group[0]);
    }
    return {
      subject: c.subject,
      topic: c.topic,
      totalCount: deduped.length,
      repeatCount: deduped.filter((q) => q.repeatedIn && q.repeatedIn.length > 1).length,
      editions: [...c.editions].sort((a, b) => a - b),
      questionIds: deduped.map((q) => q.id),
    };
  })
  .sort((a, b) => a.subject.localeCompare(b.subject) || b.totalCount - a.totalCount);

// Also rebuild duplicateAliases symmetrically using the exact same normalizeTerm!
const allForAliases = [];
for (const ed of manifest.editions) {
  const qs = JSON.parse(fs.readFileSync(path.join(DATA_DIR, `bcs-${ed.number}.json`), 'utf8'));
  allForAliases.push(...qs);
}
const dedupGroups = new Map();
for (const q of allForAliases) {
  const ans = q.correctIndex >= 0 && q.options[q.correctIndex] ? q.options[q.correctIndex].text : '';
  const key = `${normalizeTerm(q.question)}::${normalizeTerm(ans)}`;
  if (!dedupGroups.has(key)) dedupGroups.set(key, []);
  dedupGroups.get(key).push(q.id);
}
const duplicateAliases = {};
for (const ids of dedupGroups.values()) {
  if (ids.length > 1) {
    for (const id of ids) {
      duplicateAliases[id] = ids.filter((o) => o !== id);
    }
  }
}

manifest.totalQuestions = totalQs;
manifest.totalWithExplanation = totalWithExpl;
manifest.duplicateAliases = duplicateAliases;
manifest.generatedAt = new Date().toISOString();

fs.writeFileSync(CHAPTERS_PATH, JSON.stringify(chaptersArr));
fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

console.log(`=== RECLASSIFY COMPLETE ===`);
console.log(`Total questions: ${totalQs} | Curated preserved: ${totalCurated} | Moved: ${movedCount} | Chapters: ${chaptersArr.length}`);
console.log('\n=== TOP FLOWS ===');
for (const [k, v] of Object.entries(flow).sort((a, b) => b[1] - a[1]).slice(0, 20)) {
  console.log(`  ${k.padEnd(32)} ${v}`);
}
console.log('\n=== CHAPTERS SUMMARY ===');
const bySubj = {};
for (const c of chaptersArr) {
  bySubj[c.subject] = bySubj[c.subject] || [];
  bySubj[c.subject].push(`${c.topic} (${c.totalCount})`);
}
for (const [s, list] of Object.entries(bySubj)) {
  console.log(`[${s}] (${list.length}): ${list.join(', ')}`);
}
