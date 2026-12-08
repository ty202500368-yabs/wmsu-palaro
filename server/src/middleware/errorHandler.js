export function errorHandler(err, req, res, _next) {
  if (err?.name === 'ZodError') {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
  }

  if (err?.code === '23505') {
    return res.status(409).json({ error: 'Duplicate record already exists' });
  }

  if (err?.code === '23503') {
    return res.status(400).json({ error: 'Referenced record does not exist' });
  }

  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Uploaded file exceeds the maximum allowed size' });
  }

  console.error(err);
  return res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
}
