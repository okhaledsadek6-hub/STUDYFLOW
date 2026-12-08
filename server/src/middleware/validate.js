// validate({ params, query, body }) parses each part with a zod schema and replaces it with the parsed value.
module.exports = schemas => (req, res, next) => {
  try {
    if (schemas.params) req.params = schemas.params.parse(req.params);
    if (schemas.query) req.query = schemas.query.parse(req.query);
    if (schemas.body) req.body = schemas.body.parse(req.body);
    next();
  } catch (err) { next(err); }
};
