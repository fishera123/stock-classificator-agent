import { registerAs } from '@nestjs/config';
import Joi from 'joi';

export default registerAs('apiProviders', () => {
  const values = {
    polygon: {
      apiKey: process.env.POLYGON_API_KEY,
      requestsPerSecond: process.env.POLYGON_REQUESTS_PER_SECOND || 100,
      maxConcurrency: process.env.POLYGON_MAX_CONCURRENCY || 5, // Reduced from 10 to 5
      verbose: process.env.POLYGON_VERBOSE || false,
    },
    finHub: {
      apiKey: process.env.FINHUB_API_KEY,
      requestsPerMinute: process.env.FINHUB_REQUESTS_PER_MINUTE || 5,
      maxConcurrency: process.env.FINHUB_MAX_CONCURRENCY || 1,
    },
  };
  // Joi validations
  const schema = Joi.object({
    polygon: Joi.object({
      apiKey: Joi.string().required(),
      requestsPerSecond: Joi.number().optional().default(100),
      maxConcurrency: Joi.number().optional().default(5), // Updated default
      verbose: Joi.boolean().optional().default(false),
    }),
    finHub: Joi.object({
      apiKey: Joi.string().required(),
      requestsPerMinute: Joi.number().optional().default(5),
      maxConcurrency: Joi.number().optional().default(1),
    }),
  });

  const { error } = schema.validate(values, { abortEarly: false });

  if (error) {
    throw new Error(
      `Validation failed - Is there an environment variable missing?
        ${error.message}`,
    );
  }

  return values;
});
