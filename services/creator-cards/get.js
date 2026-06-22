const validator = require('@app-core/validator');
const { throwAppError } = require('@app-core/errors');
const CreatorCardRepo = require('@app/repository/creator-card');
const Messages = require('@app/messages/creator-card');

const spec = `root {
  slug string<trim>
  access_code? string<trim>
}`;

const parsedSpec = validator.parse(spec);

function serializeCard(card) {
  const doc = { ...card };
  doc.id = doc._id;
  delete doc._id;
  delete doc.__v;
  delete doc.access_code;
  return doc;
}

async function getCreatorCard(serviceData, options = {}) {
  const data = validator.validate(serviceData, parsedSpec);

  const card = await CreatorCardRepo.findOne({
    query: { slug: data.slug, deleted: { $in: [null, 0] } },
  });

  if (!card) {
    throwAppError(Messages.CARD_NOT_FOUND, 'NF01');
  }

  if (card.status === 'draft') {
    throwAppError(Messages.CARD_NOT_FOUND, 'NF02');
  }

  if (card.access_type === 'private' && !data.access_code) {
    throwAppError(Messages.ACCESS_CODE_MISSING, 'AC03');
  }

  if (card.access_type === 'private' && data.access_code !== card.access_code) {
    throwAppError(Messages.ACCESS_CODE_INVALID, 'AC04');
  }

  return serializeCard(card);
}

module.exports = getCreatorCard;
