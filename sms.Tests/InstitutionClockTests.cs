using System;
using System.Collections.Generic;
using Microsoft.Extensions.Configuration;
using Xunit;

using CrudOperation.Application.Services.Common;
using CrudOperation.Domain.Entities;
namespace CrudOperation.Tests;

public class InstitutionClockTests
{
    [Fact]
    public void Uses_configured_institution_timezone_for_today()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Institution:TimeZoneId"] = "UTC"
            })
            .Build();

        var clock = new InstitutionClock(configuration);

        Assert.Equal(DateOnly.FromDateTime(DateTime.UtcNow), clock.Today);
        Assert.Equal("UTC", clock.TimeZoneId);
    }
}
