-- 5 Dec 2026 (Arpit): an arzi can't be for a person ("item name is just a person: wife, biwi, girlfriend, GF,
-- bride, dulhan, husband and so on"); condoms are blocked; and so is any sexually explicit term.
-- Checked against every arzi and opinion on live first: only already-hidden posts match. Left out on purpose
-- (innocent meanings): mutthi (a handful), nipple (feeding bottles), lube (bike chains), escort (Escorts
-- tractors), nude (lipstick shades), naked, breast, lingerie, chod (chhod do), लिंग (gender).

-- 1. Sexual words. match_start = also words that start with it (condom → condoms).
insert into public.blocked_words (word, match_start)
select v.word, v.match_start from (values
  ('condom', true), ('kondom', true), ('कंडोम', true), ('intercourse', true), ('sexy', false), ('sexi', false),
  ('sext', true), ('anal', false), ('boner', false), ('clitoris', false), ('cock', false), ('cocks', false),
  ('creampie', true), ('cumshot', true), ('deepthroat', true), ('ejaculat', true), ('fellatio', false),
  ('fetish', true), ('foreplay', true), ('gangbang', true), ('genital', true), ('hentai', true), ('incest', true),
  ('jizz', true), ('kamasutra', true), ('kinky', false), ('orgy', false), ('orgies', false), ('penis', true),
  ('pussy', true), ('rimjob', true), ('scrotum', false), ('semen', false), ('sperm', false), ('stripper', true),
  ('striptease', true), ('threesome', true), ('tits', false), ('titties', false), ('vagina', true),
  ('viagra', false), ('vibrator', true), ('voyeur', true), ('wank', true), ('xvideo', true), ('xhamster', true),
  ('camgirl', true), ('bondage', true), ('dominatrix', true), ('cuckold', true), ('smut', false),
  ('nudity', false), ('blue film', false), ('call girl', false), ('booty call', false),
  ('nangi', true), ('chuchi', true), ('chuche', false), ('sambhog', true), ('chudne', false), ('chudwa', true),
  ('सेक्स', true), ('सेक्सी', false), ('नंगी', true), ('संभोग', true), ('चूची', true), ('वीर्य', false),
  ('योनि', true), ('ब्लू फिल्म', false)
) v(word, match_start)
where not exists (select 1 from public.blocked_words b where b.word = v.word);

-- 2. A person as the whole item ("Wife", "New girlfriend", "2nd biwi"); "Necklace for wife" is fine.
create or replace function public.is_person_item(item text)
returns boolean language sql immutable set search_path = public as $$
  with words as (
    select x from regexp_split_to_table(public.normalize_text(item), ' ') x
     where x <> '' and x !~ '^[0-9]+(st|nd|rd|th)?$'
       and x not in (select public.normalize_text(f) from unnest(array[
         'a', 'an', 'the', 'my', 'new', 'one', 'another', 'second', 'ek', 'meri', 'mera', 'apni', 'apna', 'nayi',
         'naya', 'nai', 'koi', 'एक', 'मेरी', 'मेरा', 'नई', 'नया']) f)
  )
  select exists (select 1 from words) and not exists (
    select 1 from words where x not in (select public.normalize_text(p) from unnest(array[
      'wife', 'wifey', 'wives', 'girlfriend', 'girlfriends', 'gf', 'boyfriend', 'bf', 'bride', 'groom', 'husband',
      'hubby', 'spouse', 'girl', 'girls', 'woman', 'women', 'lady', 'ladies', 'man', 'men', 'boy', 'boys',
      'biwi', 'bivi', 'bibi', 'patni', 'pati', 'dulhan', 'dulha', 'dulhaniya', 'ladki', 'ladkiyan', 'ladka', 'ladke',
      'aurat', 'bahu', 'बीवी', 'बीबी', 'पत्नी', 'पति', 'दुल्हन', 'दूल्हा', 'लड़की', 'लड़कियां', 'लड़का', 'औरत', 'बहू',
      'गर्लफ्रेंड', 'बॉयफ्रेंड', 'वाइफ', 'हसबैंड']) p)
  )
$$;

create or replace function public.reject_abuse()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'requests' then
    if public.contains_abuse(concat_ws(' ', new.item, new.reason, new.alternative)) then
      raise exception 'ABUSE_BLOCKED';
    end if;
    if public.is_person_item(new.item) then
      -- the sentence shows as is in app versions that don't know this code yet
      raise exception 'PERSON_BLOCKED: An arzi is for something you buy, not a person.';
    end if;
    if public.contains_contact_info(concat_ws(' ', new.item, new.reason, new.alternative)) then
      raise exception 'CONTACT_BLOCKED';
    end if;
    if not public.link_allowed(new.link) then
      raise exception 'LINK_NOT_ALLOWED';
    end if;
  elsif tg_table_name = 'comments' then
    if public.contains_abuse(new.body) then
      raise exception 'ABUSE_BLOCKED';
    end if;
    if public.contains_contact_info(new.body) then
      raise exception 'CONTACT_BLOCKED';
    end if;
  end if;
  return new;
end $$;
