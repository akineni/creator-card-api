const validator = require('@app-core/validator');
const { throwAppError } = require('@app-core/errors');
const CreatorCardRepo = require('@app/repository/creator-card');
const Messages = require('@app/messages/creator-card');

const spec = `root {
  slug string<trim>
  creator_reference string<trim|length:20>
}`;

const parsedSpec = validator.parse(spec);

function serializeCard(card) {
  const doc = { ...card };
  doc.id = doc._id;
  delete doc._id;
  delete doc.__v;
  return doc;
}

async function deleteCreatorCard(serviceData, options = {}) {
  const data = validator.validate(serviceData, parsedSpec);

  const card = await CreatorCardRepo.findOne({
    query: { slug: data.slug, deleted: { $in: [null, 0] } },
  });

  if (!card) {
    throwAppError(Messages.CARD_NOT_FOUND, 'NF01');
  }

  await CreatorCardRepo.updateOne({
    query: { _id: card._id },
    updateValues: { deleted: Date.now() },
  });

  const deletedCard = await CreatorCardRepo.raw().findOne({ _id: card._id }).lean();

  return serializeCard(deletedCard);
}

module.exports = deleteCreatorCard;
