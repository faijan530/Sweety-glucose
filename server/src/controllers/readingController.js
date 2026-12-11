const readingService = require('../services/readingService');

async function createReading(req, res, next) {
  try {
    const reading = await readingService.createReading(req.user.id, req.body);
    return res.status(201).json({
      success: true,
      data: { reading },
    });
  } catch (err) {
    return next(err);
  }
}

async function listReadings(req, res, next) {
  try {
    const readings = await readingService.listReadings(req.user.id, req.query);
    return res.status(200).json({
      success: true,
      data: { readings },
    });
  } catch (err) {
    return next(err);
  }
}

async function getReadingById(req, res, next) {
  try {
    const reading = await readingService.getReadingById(
      req.user.id,
      req.params.id
    );
    return res.status(200).json({
      success: true,
      data: { reading },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateReading(req, res, next) {
  try {
    const reading = await readingService.updateReading(
      req.user.id,
      req.params.id,
      req.body
    );
    return res.status(200).json({
      success: true,
      data: { reading },
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteReading(req, res, next) {
  try {
    await readingService.deleteReading(req.user.id, req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Reading deleted successfully',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createReading,
  listReadings,
  getReadingById,
  updateReading,
  deleteReading,
};
