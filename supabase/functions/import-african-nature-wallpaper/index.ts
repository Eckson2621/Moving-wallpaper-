import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

type CuratedItem = {
  fileTitle: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  country: string | null;
  region: string | null;
  location: string;
  tags: string[];
  sceneType?: "nature" | "city";
};

// Selected after checking the Commons file pages, original dimensions, duration and reuse licences.
// All entries are imported as unpublished drafts; no asset is auto-published.
const CURATED: CuratedItem[] = [
  {
    fileTitle: "File:Wildebeest herd running in the Maasai Mara National Reserve.webm",
    slug: "kenya-wildebeest-maasai-mara-motion",
    title: "Wildebeest wa Maasai Mara",
    description: "Kundi la nyumbu wakitembea na kukimbia katika nyanda za Maasai Mara, Kenya.",
    category: "african-wildlife", country: "KE", region: "east", location: "Maasai Mara, Kenya",
    tags: ["Kenya", "Maasai Mara", "Nyumbu", "Wanyamapori", "Savanna", "Wildlife"],
  },
  {
    fileTitle: "File:African Elephant Feeding in a Game Park.webm",
    slug: "uganda-african-elephant-murchison-motion",
    title: "Tembo wa Murchison Falls",
    description: "Tembo wa Afrika akielekea msituni kutafuta chakula katika Murchison Falls National Park, Uganda.",
    category: "african-wildlife", country: "UG", region: "east", location: "Murchison Falls National Park, Uganda",
    tags: ["Uganda", "Murchison Falls", "Tembo", "Wanyamapori", "Wildlife"],
  },
  {
    fileTitle: "File:Large herd of African buffaloes in the Maasai Mara National Reserve.webm",
    slug: "kenya-african-buffaloes-maasai-mara-motion",
    title: "Nyati wa Maasai Mara",
    description: "Kundi kubwa la nyati wa Afrika wakichunga katika nyanda za Maasai Mara, Kenya.",
    category: "african-wildlife", country: "KE", region: "east", location: "Maasai Mara, Kenya",
    tags: ["Kenya", "Maasai Mara", "Nyati", "Wanyamapori", "Savanna", "Wildlife"],
  },
  {
    fileTitle: "File:Owu Falls.webm",
    slug: "nigeria-owu-falls-motion",
    title: "Maporomoko ya Owu",
    description: "Maji ya maporomoko ya Owu nchini Nigeria wakati wa mvua.",
    category: "african-waterways", country: "NG", region: "west", location: "Owu Falls, Nigeria",
    tags: ["Nigeria", "Owu Falls", "Maporomoko", "Maji", "Asili"],
  },

  {
    fileTitle: "File:Elephant at Mole National Park in Ghana.webm",
    slug: "ghana-mole-national-park-elephant-motion",
    title: "Tembo wa Mole National Park",
    description: "Tembo wa Afrika akitembea katika mazingira ya Mole National Park, Ghana.",
    category: "african-wildlife", country: "GH", region: "west", location: "Mole National Park, Ghana",
    tags: ["Ghana", "Mole National Park", "Tembo", "Wanyamapori", "Savanna", "Wildlife"],
  },
  {
    fileTitle: "File:Bongo Dar Es Salaam.webm",
    slug: "tanzania-dar-es-salaam-magomeni-motion",
    title: "Jioni ya Dar es Salaam",
    description: "Mwendo wa maisha ya jioni katika Magomeni Kagera, Dar es Salaam, Tanzania.",
    category: "tanzania-dynamic", country: "TZ", region: "east", location: "Magomeni Kagera, Dar es Salaam, Tanzania",
    tags: ["Tanzania", "Dar es Salaam", "Magomeni", "Jiji", "Maisha ya mjini"], sceneType: "city",
  },
  {
    fileTitle: "File:TAZARA Flyover.webm",
    slug: "tanzania-tazara-flyover-motion",
    title: "Mandhari ya TAZARA",
    description: "Mandhari ya usafiri na miundombinu ya Tanzania katika video ya TAZARA Flyover.",
    category: "tanzania-dynamic", country: "TZ", region: "east", location: "Tanzania",
    tags: ["Tanzania", "TAZARA", "Usafiri", "Miundombinu", "Jiji"], sceneType: "city",
  },
  {
    fileTitle: "File:Dzanga Bai panorama with forest elephants - August 2018 01.webm",
    slug: "central-africa-dzanga-bai-forest-elephants-motion",
    title: "Tembo wa Msitu wa Dzanga Bai",
    description: "Tembo wa msituni wakikusanyika katika uwanda wa Dzanga Bai, Central African Republic.",
    category: "african-wildlife", country: "CF", region: "central", location: "Dzanga Bai, Dzanga-Sangha Special Reserve, Central African Republic",
    tags: ["Central African Republic", "Dzanga Bai", "Tembo wa msituni", "Misitu", "Wanyamapori"],
  },

  {
    fileTitle: "File:Side view video of Kawaida Waterfall cascading, Cianda, Kiambu County.webm",
    slug: "kenya-kawaida-waterfall-motion",
    title: "Maporomoko ya Kawaida",
    description: "Maji yakitiririka kutoka kwenye miamba na kuingia kwenye bwawa dogo, yakizungukwa na mimea ya kijani katika Kiambu, Kenya.",
    category: "african-waterways", country: "KE", region: "east", location: "Cianda, Kiambu County, Kenya",
    tags: ["Kenya", "Kiambu", "Kawaida", "Maporomoko", "Maji", "Misitu"],
  },
  {
    fileTitle: "File:Green leaf.webm",
    slug: "nigeria-potiskum-green-forest-motion",
    title: "Majani Mabichi ya Msitu wa Potiskum",
    description: "Majani ya mti wa kijani katika msitu wa Potiskum, kaskazini mwa Nigeria.",
    category: "african-forests-plants", country: "NG", region: "west", location: "Potiskum, Yobe State, Nigeria",
    tags: ["Nigeria", "Potiskum", "Msitu", "Mimea", "Majani", "Asili"],
  },
  {
    fileTitle: "File:Bog Mount Kenya.webm",
    slug: "kenya-mount-kenya-boggy-heathland-motion",
    title: "Nyanda za Juu za Mlima Kenya",
    description: "Mandhari ya nyanda zenye unyevunyevu na mimea ya milimani kwenye Mlima Kenya.",
    category: "african-landscapes", country: "KE", region: "east", location: "Mount Kenya, Kenya",
    tags: ["Kenya", "Mlima Kenya", "Milima", "Nyanda za juu", "Mimea"],
  },
  {
    fileTitle: "File:Africa 45.webm",
    slug: "egypt-africa-climate-weather-motion",
    title: "Hali ya Hewa ya Afrika Kaskazini",
    description: "Mandhari ya hali ya hewa kutoka Misri, katika mkusanyiko wa Climate and Weather in Africa.",
    category: "african-skies-weather", country: "EG", region: "north", location: "Egypt",
    tags: ["Misri", "Afrika Kaskazini", "Hali ya hewa", "Anga", "Mawingu"],
  },
  {
    fileTitle: "File:Africa Vegetation Mosaic Time-lapse 2019 (50908251776).webm",
    slug: "africa-vegetation-mosaic-satellite-timelapse",
    title: "Mabadiliko ya Uoto wa Afrika",
    description: "Mfululizo mfupi wa picha za satelaiti unaoonyesha mabadiliko ya uoto wa Afrika.",
    category: "african-landscapes", country: null, region: null, location: "Afrika",
    tags: ["Afrika", "Uoto", "Misitu", "Satelaiti", "Time-lapse"],
  },

  {
    fileTitle: "File:Morocco Chefchaouen.webm",
    slug: "morocco-chefchaouen-blue-city-motion",
    title: "Jiji la Bluu la Chefchaouen",
    description: "Mandhari ya mji wa Chefchaouen nchini Morocco, unaojulikana kwa rangi zake za bluu.",
    category: "african-tourism", country: "MA", region: "north", location: "Chefchaouen, Morocco",
    tags: ["Morocco", "Chefchaouen", "Utalii", "Miji", "Afrika Kaskazini"], sceneType: "city",
  },
  {
    fileTitle: "File:Coastline Road of Miller's Point, Western Cape, South Africa (02).webm",
    slug: "south-africa-millers-point-coastline-motion",
    title: "Pwani ya Miller's Point",
    description: "Barabara ya pwani na mandhari ya bahari katika Miller's Point, Western Cape, Afrika Kusini.",
    category: "african-oceans-coasts", country: "ZA", region: "south", location: "Miller's Point, Western Cape, South Africa",
    tags: ["South Africa", "Western Cape", "Miller's Point", "Bahari", "Pwani", "Mandhari"],
  },

  {
    fileTitle: "File:Great Rift Valley Viewpoint along Nairobi-Nakuru highway, Kenya.webm",
    slug: "kenya-great-rift-valley-mai-mahiu-motion",
    title: "Mandhari ya Bonde la Ufa la Afrika",
    description: "Mwonekano mpana wa Bonde la Ufa kutoka kituo cha Mai Mahiu, Kenya.",
    category: "african-landscapes", country: "KE", region: "east", location: "Mai Mahiu Viewpoint, Kenya",
    tags: ["Kenya", "Great Rift Valley", "Mai Mahiu", "Bonde la Ufa", "Mandhari", "Milima"],
  },
  {
    fileTitle: "File:Gazelles at the Oribi Gorge Nature reserve 1.webm",
    slug: "south-africa-oribi-gorge-blesbok-motion",
    title: "Wanyamapori wa Oribi Gorge",
    description: "Blesbok wakionekana katika hifadhi ya Oribi Gorge, Afrika Kusini.",
    category: "african-wildlife", country: "ZA", region: "south", location: "Oribi Gorge Nature Reserve, South Africa",
    tags: ["South Africa", "Oribi Gorge", "Blesbok", "Wanyamapori", "Hifadhi"],
  },
  {
    fileTitle: "File:Sipi Falls.webm",
    slug: "uganda-sipi-falls-motion",
    title: "Maporomoko ya Sipi",
    description: "Maji yakishuka kwenye maporomoko ya Sipi katika eneo la Kapchorwa, mashariki mwa Uganda.",
    category: "african-waterways", country: "UG", region: "east", location: "Sipi Falls, Kapchorwa, Uganda",
    tags: ["Uganda", "Sipi Falls", "Kapchorwa", "Maporomoko", "Maji", "Mandhari"],
  },
  {
    fileTitle: "File:Victoria Falls 2019 8.webm",
    slug: "zimbabwe-victoria-falls-motion",
    title: "Maporomoko ya Victoria",
    description: "Mandhari ya maji yanayotiririka katika Maporomoko ya Victoria, Zimbabwe.",
    category: "african-waterways", country: "ZW", region: "south", location: "Victoria Falls, Zimbabwe",
    tags: ["Zimbabwe", "Victoria Falls", "Maji", "Maporomoko", "Asili"],
  },
  {
    fileTitle: "File:Traditional Maasai homestead in Amboseli, southern Kenya.webm",
    slug: "kenya-amboseli-maasai-homestead-motion",
    title: "Makazi ya Amboseli",
    description: "Picha ya angani ya manyatta na makazi yaliyo katika eneo la Amboseli, kusini mwa Kenya.",
    category: "african-tourism", country: "KE", region: "east", location: "Amboseli, southern Kenya",
    tags: ["Kenya", "Amboseli", "Makazi", "Mandhari", "Utalii"],
  },

  {
    fileTitle: "File:Erin-Ijesha Waterfalls.webm",
    slug: "nigeria-erin-ijesha-waterfalls-motion",
    title: "Maporomoko ya Erin-Ijesha",
    description: "Maji yakishuka katika maporomoko ya Erin-Ijesha nchini Nigeria.",
    category: "african-waterways", country: "NG", region: "west", location: "Erin-Ijesha Waterfalls, Osun State, Nigeria",
    tags: ["Nigeria", "Erin-Ijesha", "Maporomoko", "Maji", "Asili"],
  },
  {
    fileTitle: "File:Guta in town.webm",
    slug: "tanzania-guta-in-town-motion",
    title: "Mwendo wa Maisha ya Mjini Tanzania",
    description: "Klipu fupi ya maisha ya mjini iliyowasilishwa kwenye mkusanyiko wa Africa on the Move kutoka Tanzania.",
    category: "tanzania-dynamic", country: "TZ", region: "east", location: "Tanzania (Commons source attribution)",
    tags: ["Tanzania", "Maisha ya mjini", "Usafiri", "Africa on the Move"], sceneType: "city",
  },
  {
    fileTitle: "File:Estuary 7770.webm",
    slug: "ghana-anyanui-adziza-estuary-motion",
    title: "Mwinuko wa Maji wa Anyanui na Adziza",
    description: "Mandhari ya estuary kati ya Anyanui na Adziza nchini Ghana.",
    category: "african-waterways", country: "GH", region: "west", location: "Between Anyanui and Adziza, Ghana",
    tags: ["Ghana", "Anyanui", "Adziza", "Estuary", "Maji", "Pwani"],
  },
  {
    fileTitle: "File:Cape Point, South Africa.webm",
    slug: "south-africa-cape-point-clouds-motion",
    title: "Mawingu ya Cape Point",
    description: "Mawingu yakisafiri kutoka upande wa Bahari ya Atlantiki kuelekea False Bay karibu na Cape Point.",
    category: "african-oceans-coasts", country: "ZA", region: "south", location: "Cape Point, Western Cape, South Africa",
    tags: ["South Africa", "Cape Point", "Mawingu", "Bahari ya Atlantiki", "Pwani"],
  },
  {
    fileTitle: "File:Cape Town Beach Sunset.webm",
    slug: "south-africa-cape-town-beach-sunset-motion",
    title: "Machweo ya Pwani ya Cape Town",
    description: "Mandhari ya machweo katika ufukwe wa Cape Town, Afrika Kusini.",
    category: "african-oceans-coasts", country: "ZA", region: "south", location: "Cape Town, Western Cape, South Africa",
    tags: ["South Africa", "Cape Town", "Machweo", "Pwani", "Bahari"],
  },


  {
    fileTitle: "File:Karkloof Falls.webm",
    slug: "south-africa-karkloof-falls-motion",
    title: "Maporomoko ya Karkloof",
    description: "Maji yakishuka katika maporomoko ya Karkloof, KwaZulu-Natal, Afrika Kusini.",
    category: "african-waterways", country: "ZA", region: "south", location: "Karkloof Falls, KwaZulu-Natal, South Africa",
    tags: ["South Africa", "Karkloof", "Maporomoko", "Maji", "Asili"],
  },
  {
    fileTitle: "File:Top of the Murchision Falls on the river Nile.webm",
    slug: "uganda-murchison-falls-nile-top-motion",
    title: "Mto Nile na Maporomoko ya Murchison",
    description: "Maji ya Mto Nile yakipita kwenye eneo la juu la maporomoko ya Murchison nchini Uganda.",
    category: "african-waterways", country: "UG", region: "east", location: "Murchison Falls, River Nile, Uganda",
    tags: ["Uganda", "Murchison Falls", "Mto Nile", "Maporomoko", "Maji"],
  },
  {
    fileTitle: "File:The Murchision Falls on River Nile.webm",
    slug: "uganda-murchison-falls-river-nile-motion",
    title: "Maji ya Murchison Falls",
    description: "Mwonekano wa maji yanayotiririka katika maporomoko ya Murchison kwenye Mto Nile, Uganda.",
    category: "african-waterways", country: "UG", region: "east", location: "Murchison Falls, River Nile, Uganda",
    tags: ["Uganda", "Murchison Falls", "River Nile", "Maji", "Mandhari"],
  },


  {
    fileTitle: "File:African buffaloes grazing in the Maasai Mara National Reserve.webm",
    slug: "kenya-african-buffaloes-grazing-maasai-mara-motion",
    title: "Nyati Wakichunga Maasai Mara",
    description: "Nyati watatu wa Afrika wakichunga katika nyanda za kijani za Maasai Mara, Kenya.",
    category: "african-wildlife", country: "KE", region: "east", location: "Maasai Mara National Reserve, Kenya",
    tags: ["Kenya", "Maasai Mara", "Nyati", "Wanyamapori", "Savanna", "Wildlife"],
  },


  {
    fileTitle: "File:African Wild Dogs (Lycaon pictus).webm",
    slug: "south-africa-african-wild-dogs-kruger-motion",
    title: "Mbwa Mwitu wa Afrika",
    description: "Mbwa mwitu wa Afrika wakionekana karibu na N'watimhiri Causeway katika Hifadhi ya Kruger, Afrika Kusini.",
    category: "african-wildlife", country: "ZA", region: "south", location: "Kruger National Park, Mpumalanga, South Africa",
    tags: ["South Africa", "Kruger", "Mbwa mwitu", "African wild dogs", "Wanyamapori"],
  },
  {
    fileTitle: "File:Birds living in their natural habitat.webm",
    slug: "ghana-birds-natural-habitat-motion",
    title: "Ndege wa Mazingira Asilia Ghana",
    description: "Ndege wakiishi katika mazingira yao ya asili nchini Ghana, kutoka mkusanyiko wa Home + Habitat in Africa.",
    category: "african-wildlife", country: "GH", region: "west", location: "Ghana",
    tags: ["Ghana", "Ndege", "Mazingira asilia", "Wanyamapori", "Home and Habitat Africa"],
  },


  {
    fileTitle: "File:Forest elephants gathering at Dzanga Bai.webm",
    slug: "central-africa-dzanga-bai-elephants-gathering-motion",
    title: "Tembo wa Msitu Wakikusanyika Dzanga Bai",
    description: "Tembo wa msituni wa Afrika wakikusanyika katika uwanda wa Dzanga Bai, Central African Republic.",
    category: "african-wildlife", country: "CF", region: "central", location: "Dzanga Bai, Dzanga-Sangha Special Reserve, Central African Republic",
    tags: ["Central African Republic", "Dzanga Bai", "Tembo wa msituni", "Misitu", "Wanyamapori"],
  },


  {
    fileTitle: "File:Small african fan palm tree giginya.webm",
    slug: "nigeria-potiskum-african-fan-palm-motion",
    title: "Mtende wa Giginya wa Potiskum",
    description: "Mmea wa mtende wa Kiafrika aina ya giginya katika msitu wa Potiskum, kaskazini mwa Nigeria.",
    category: "african-forests-plants", country: "NG", region: "west", location: "Potiskum, Yobe State, Nigeria",
    tags: ["Nigeria", "Potiskum", "Giginya", "Mtende wa Afrika", "Mimea", "Msitu"],
  },
  {
    fileTitle: "File:Wildlife Habitat in Africa.webm",
    slug: "africa-wildlife-habitat-motion",
    title: "Makazi ya Wanyamapori Afrika",
    description: "Mandhari ya wanyamapori katika mazingira yao ya asili, kutoka mradi wa Home + Habitat in Africa nchini Nigeria.",
    category: "african-wildlife", country: "NG", region: "west", location: "Nigeria (Home + Habitat in Africa project)",
    tags: ["Nigeria", "Wanyamapori", "Mazingira asilia", "Home and Habitat Africa", "Asili"],
  },

];

function clean(value: unknown): string {
  return String(value ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ")
    .replace(/&#160;/g, " ").replace(/\s+/g, " ").trim();
}
function licenseAllowed(name: string, url: string): boolean {
  const n = name.toLowerCase();
  const u = url.toLowerCase();
  const ccBy4 = n.includes("cc by 4.0") && u.includes("creativecommons.org/licenses/by/4.0");
  const ccBySa4 = n.includes("cc by-sa 4.0") && u.includes("creativecommons.org/licenses/by-sa/4.0");
  const ccBy2 = n.includes("cc by 2.0") && u.includes("creativecommons.org/licenses/by/2.0");
  const ccBy3 = n.includes("cc by 3.0") && u.includes("creativecommons.org/licenses/by/3.0");
  const ccBySa2 = n.includes("cc by-sa 2.0") && u.includes("creativecommons.org/licenses/by-sa/2.0");
  const cc0 = n.includes("cc0 1.0") && u.includes("creativecommons.org/publicdomain/zero/1.0");
  return ccBy4 || ccBySa4 || ccBy2 || ccBy3 || ccBySa2 || cc0;
}
async function importOne(db: ReturnType<typeof createClient>, item: CuratedItem) {
  const { data: existing } = await db.from("wallpapers").select("id").eq("slug", item.slug).maybeSingle();
  if (existing) return { slug: item.slug, status: "already_imported", wallpaper_id: existing.id };

  const api = new URL("https://commons.wikimedia.org/w/api.php");
  api.search = new URLSearchParams({
    action: "query", titles: item.fileTitle, prop: "imageinfo",
    iiprop: "url|extmetadata|size|mime", iiurlwidth: "900", format: "json",
  }).toString();
  const metaResponse = await fetch(api, {
    headers: { "User-Agent": "MAMU/1.0 (free licensed motion wallpaper importer; contact via Wikimedia Commons)" },
  });
  if (!metaResponse.ok) throw new Error(item.slug + ": Commons metadata HTTP " + metaResponse.status);
  const json = await metaResponse.json();
  const page = Object.values(json?.query?.pages ?? {})[0] as any;
  const info = page?.imageinfo?.[0];
  if (!info?.url || !info?.thumburl) throw new Error(item.slug + ": source file metadata missing");

  const license = clean(info.extmetadata?.LicenseShortName?.value);
  const licenseUrl = clean(info.extmetadata?.LicenseUrl?.value);
  if (!licenseAllowed(license, licenseUrl)) throw new Error(item.slug + ": licence not in approved CC BY 4.0, CC BY-SA 4.0, CC BY 2.0, CC BY 3.0, CC BY-SA 2.0 or CC0 1.0 list (" + license + ")");
  if (!/^video\/(webm|mp4)$/i.test(info.mime ?? "")) throw new Error(item.slug + ": unsupported video MIME " + info.mime);
  if ((info.width ?? 0) < 480 || (info.height ?? 0) < 480) throw new Error(item.slug + ": source resolution below 480px");
  if ((info.width ?? 0) < (info.height ?? 0) * 0.55) throw new Error(item.slug + ": invalid video aspect ratio");

  const [videoResponse, posterResponse] = await Promise.all([fetch(info.url), fetch(info.thumburl)]);
  if (!videoResponse.ok || !posterResponse.ok) throw new Error(item.slug + ": source download failed");
  const [videoBytes, posterBytes] = await Promise.all([videoResponse.arrayBuffer(), posterResponse.arrayBuffer()]);
  if (!videoBytes.byteLength || videoBytes.byteLength > 30 * 1024 * 1024 ||
      !posterBytes.byteLength || posterBytes.byteLength > 5 * 1024 * 1024) {
    throw new Error(item.slug + ": asset exceeds the 30MB video / 5MB poster safety limit");
  }

  const artist = clean(info.extmetadata?.Artist?.value) || "As credited on Wikimedia Commons";
  const credit = clean(info.extmetadata?.Credit?.value) || artist;
  const ext = info.mime === "video/mp4" ? "mp4" : "webm";
  const videoPath = item.slug + "/original." + ext;
  const posterPath = item.slug + "/poster.jpg";
  const v = await db.storage.from("mamu-motion").upload(videoPath, new Uint8Array(videoBytes), {
    contentType: info.mime, upsert: false,
  });
  if (v.error) throw new Error(item.slug + ": video upload failed: " + v.error.message);
  const p = await db.storage.from("mamu-posters").upload(posterPath, new Uint8Array(posterBytes), {
    contentType: "image/jpeg", upsert: false,
  });
  if (p.error) {
    await db.storage.from("mamu-motion").remove([videoPath]);
    throw new Error(item.slug + ": poster upload failed: " + p.error.message);
  }

  try {
    const { data: category, error: categoryError } = await db.from("wallpaper_categories")
      .select("id").eq("slug", item.category).maybeSingle();
    if (categoryError || !category) throw new Error("category missing: " + item.category);
    const posterUrl = db.storage.from("mamu-posters").getPublicUrl(posterPath).data.publicUrl;
    const sourceNotes = [
      "Source: Wikimedia Commons.",
      "File: " + item.fileTitle,
      "Creator/uploader: " + artist,
      "Credit: " + credit,
      "Licence: " + license + " (" + licenseUrl + ")",
      "Original source: https://commons.wikimedia.org/wiki/" + encodeURIComponent(item.fileTitle).replace(/%3A/g, ":").replace(/%20/g, "_"),
      "Imported as unpublished draft. Retain attribution and comply with licence terms; CC BY-SA adaptations must use the same or a compatible licence.",
    ].join(" ");
    const { data: wallpaper, error: insertError } = await db.from("wallpapers").insert({
      category_id: category.id, slug: item.slug, title: item.title, description: item.description,
      preview_url: posterUrl, poster_url: posterUrl, asset_path: videoPath,
      content_type: "video", supported_platforms: ["android"], is_call_theme: true,
      is_premium: false, is_published: false, sort_order: 10,
      mood_tags: item.tags, country_code: item.country, region_slug: item.region,
      location_name: item.location, scene_type: item.sceneType ?? "nature", motion_mode: "loop",
      loop_duration_seconds: Math.max(2, Math.min(180, Math.round(Number(info.length) || 12))),
      is_dynamic: false,
      editorial_note: "Unpublished Call Screen draft. Verify crop, playback, loop, file size, audio policy and device compatibility. WebM source is Android-review only until MP4/iOS compatibility is tested.",
      source_notes: sourceNotes,
    }).select("id").single();
    if (insertError || !wallpaper) throw new Error("wallpaper row insert failed: " + (insertError?.message ?? "unknown"));
    const { error: variantError } = await db.from("wallpaper_motion_variants").insert({
      wallpaper_id: wallpaper.id, variant_code: "default_loop", asset_path: videoPath,
      poster_path: posterPath, motion_type: "video", time_windows: [], weather_conditions: [],
      region_codes: item.region ? [item.region] : [], priority: 0, is_active: true,
    });
    if (variantError) {
      await db.from("wallpapers").delete().eq("id", wallpaper.id);
      throw new Error("motion variant insert failed: " + variantError.message);
    }
    return {
      slug: item.slug, status: "imported_as_draft", wallpaper_id: wallpaper.id,
      title: item.title, creator: artist, licence: license, format: info.mime,
      width: info.width, height: info.height, duration_seconds: info.length,
      video_bytes: videoBytes.byteLength, poster_bytes: posterBytes.byteLength,
      source: "https://commons.wikimedia.org/wiki/" + encodeURIComponent(item.fileTitle).replace(/%3A/g, ":").replace(/%20/g, "_"),
      published: false,
    };
  } catch (error) {
    await Promise.all([
      db.storage.from("mamu-motion").remove([videoPath]),
      db.storage.from("mamu-posters").remove([posterPath]),
    ]);
    throw error;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY");
  if (!url || !anon || !service) return reply({ error: "server_configuration_error" }, 500);
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply({ error: "unauthorized" }, 401);
  const userClient = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user || userData.user.is_anonymous) return reply({ error: "permanent_admin_identity_required" }, 401);
  const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: restriction, error: restrictionError } = await db.from("account_restrictions").select("is_suspended").eq("user_id", userData.user.id).maybeSingle();
  if (restrictionError) return reply({ error: "account_status_check_failed" }, 500);
  if (restriction?.is_suspended) return reply({ error: "account_suspended" }, 403);
  const { data: role, error: roleError } = await db.from("admin_roles").select("role")
    .eq("user_id", userData.user.id).maybeSingle();
  if (roleError || !["super_admin", "content_admin"].includes(role?.role ?? "")) {
    return reply({ error: "content_admin_required" }, 403);
  }

  let body: { start_index?: number } = {};
  try { body = await req.json(); } catch { /* first batch defaults to zero */ }
  const startIndex = Math.max(0, Math.min(CURATED.length, Math.floor(Number(body.start_index) || 0)));
  const batch = CURATED.slice(startIndex, startIndex + 3);
  const results = [];
  for (const item of batch) {
    try { results.push(await importOne(db, item)); }
    catch (error) { results.push({ slug: item.slug, status: "failed", error: error instanceof Error ? error.message : String(error) }); }
  }
  const nextIndex = startIndex + batch.length;
  return reply({
    status: nextIndex < CURATED.length ? "batch_partial" : "batch_complete",
    start_index: startIndex, next_index: nextIndex, total: CURATED.length,
    imported: results.filter(x => x.status === "imported_as_draft").length,
    already_present: results.filter(x => x.status === "already_imported").length,
    failed: results.filter(x => x.status === "failed").length,
    results, note: "All imported items remain unpublished drafts pending human review.",
  });
});
