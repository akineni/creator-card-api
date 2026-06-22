const validator = require('@app-core/validator');
const { throwAppError } = require('@app-core/errors');
const { ulid } = require('@app-core/randomness');
const CreatorCardRepo = require('@app/repository/creator-card');
const Messages = require('@app/messages/creator-card');

const spec = `root {
  title string<trim|minLength:3|maxLength:100>
  description? string<trim|maxLength:500>
  slug? string<trim|minLength:5|maxLength:50>
  creator_reference string<trim|length:20>
  links[]? {
    title string<trim|minLength:1|maxLength:100>
    url string<trim|maxLength:200>
  }
  service_rates? {
    currency string(NGN|USD|GBP|GHS)
    rates[] {
      name string<trim|minLength:3|maxLength:100>
      description? string<trim|maxLength:250>
      amount number<min:1>
    }
  }
  status string(draft|published)
  access_type? string(public|private)
  access_code? string<trim|length:6>
}`;

const parsedSpec = validator.parse(spec);

function generateSlug(title) {
  let slug = title.toLowerCase();
  slug = slug.split(' ').join('-');
  slug = slug
    .split('')
    .filter((c) => /[a-z0-9\-_]/.test(c))
    .join('');
  return slug;
}

function generateSuffix() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

function serializeCard(card) {
  const doc = { ...card };
  doc.id = doc._id;
  delete doc._id;
  delete doc.__v;
  return doc;
}

async function createCreatorCard(serviceData, options = {}) {
  const data = validator.validate(serviceData, parsedSpec);

  // default access_type
  if (!data.access_type) {
    data.access_type = 'public';
  }

  // access_code business rules
  if (data.access_type === 'private' && !data.access_code) {
    throwAppError(Messages.ACCESS_CODE_REQUIRED, 'AC01');
  }

  if (data.access_type === 'public' && data.access_code) {
    throwAppError(Messages.ACCESS_CODE_NOT_ALLOWED, 'AC05');
  }

  // validate url format for links
  if (data.links && data.links.length) {
    data.links.forEach((link) => {
      if (!link.url.startsWith('http://') && !link.url.startsWith('https://')) {
        throwAppError('Each link url must start with http:// or https://', 'INVLDDATA');
      }
    });
  }

  // validate access_code is alphanumeric
  if (data.access_code) {
    const isAlphanumeric = data.access_code.split('').every((c) => /[a-zA-Z0-9]/.test(c));
    if (!isAlphanumeric) {
      throwAppError('access_code must be exactly 6 alphanumeric characters', 'INVLDDATA');
    }
  }

  // slug handling
  let { slug } = data;

  if (!slug) {
    // auto-generate from title
    slug = generateSlug(data.title);
    if (slug.length < 5) {
      slug = `${slug}-${generateSuffix()}`;
    } else {
      // check if taken
      const existing = await CreatorCardRepo.findOne({ query: { slug } });
      if (existing) {
        slug = `${slug}-${generateSuffix()}`;
      }
    }
  } else {
    // validate slug format
    const validSlug = slug.split('').every((c) => /[a-zA-Z0-9\-_]/.test(c));
    if (!validSlug) {
      throwAppError('Slug can only contain letters, numbers, hyphens and underscores', 'INVLDDATA');
    }
    // check uniqueness
    const existing = await CreatorCardRepo.findOne({ query: { slug } });
    if (existing) {
      throwAppError(Messages.SLUG_TAKEN, 'SL02');
    }
  }

  const card = await CreatorCardRepo.create({
    _id: ulid(),
    title: data.title,
    description: data.description || null,
    slug,
    creator_reference: data.creator_reference,
    links: data.links || [],
    service_rates: data.service_rates || null,
    status: data.status,
    access_type: data.access_type,
    access_code: data.access_code || null,
    deleted: null,
  });

  return serializeCard(card);
}

module.exports = createCreatorCard;
